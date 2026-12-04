(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const state = { file: null, zip: null, info: {}, entries: [] };
  const fields = ["appName","bundleId","platform","minimumOS","releaseNotes","currentVersion","currentBuild","targetVersion","targetBuild"];
  const setStatus = (message, error=false) => {
    $("status").textContent = message;
    $("status").classList.toggle("error", error);
  };
  const humanSize = (bytes) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes/1024).toFixed(1)} KB` : `${(bytes/1048576).toFixed(2)} MB`;
  const escapeHTML = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const getText = (node) => node ? node.textContent.trim() : "";

  function parsePlistXML(xml) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Info.plist XML could not be parsed.");
    const plist = doc.querySelector("plist");
    const root = plist?.firstElementChild;
    if (!root) throw new Error("Info.plist has no plist root value.");
    function value(el) {
      if (!el) return null;
      switch (el.tagName) {
        case "dict": {
          const out = {};
          const children = [...el.children];
          for (let i=0; i<children.length; i+=2) {
            if (children[i]?.tagName === "key" && children[i+1]) out[getText(children[i])] = value(children[i+1]);
          }
          return out;
        }
        case "array": return [...el.children].map(value);
        case "string": case "date": return getText(el);
        case "integer": return Number(getText(el));
        case "real": return Number(getText(el));
        case "true": return true;
        case "false": return false;
        case "data": return getText(el);
        default: return getText(el);
      }
    }
    return value(root);
  }

  function versionParts(v) {
    const clean = String(v || "").trim().replace(/^[vV]/, "");
    if (!clean) return [];
    return clean.split(/[.+-]/).map(part => /^\d+$/.test(part) ? Number(part) : part.toLowerCase());
  }
  function compareVersions(a,b) {
    const aa=versionParts(a), bb=versionParts(b), n=Math.max(aa.length,bb.length);
    if (!aa.length || !bb.length) return null;
    for(let i=0;i<n;i++){
      const x=aa[i] ?? 0, y=bb[i] ?? 0;
      if(x===y) continue;
      if(typeof x==="number" && typeof y==="number") return x>y?1:-1;
      if(typeof x==="number") return 1;
      if(typeof y==="number") return -1;
      return x>y?1:-1;
    }
    return 0;
  }

  function renderMetadata(info) {
    const rows = [
      ["App name", info.CFBundleDisplayName || info.CFBundleName || "—"],
      ["Bundle ID", info.CFBundleIdentifier || "—"],
      ["Version", info.CFBundleShortVersionString || "—"],
      ["Build", info.CFBundleVersion ?? "—"],
      ["Minimum iOS", info.MinimumOSVersion || "Not specified"],
      ["Executable", info.CFBundleExecutable || "—"]
    ];
    $("metadataGrid").innerHTML = rows.map(([label,val]) =>
      `<div class="meta-card"><small>${escapeHTML(label)}</small><strong>${escapeHTML(val)}</strong></div>`).join("");
  }

  function renderEntries(entries) {
    $("entryCount").textContent = `${entries.length} entries`;
    $("archiveCount").textContent = `${entries.length} files`;
    const visible = entries.slice(0,250);
    $("entryList").innerHTML = visible.map(e =>
      `<div class="entry-row"><span>${escapeHTML(e.name)}</span><span>${escapeHTML(e.size)}</span></div>`).join("") +
      (entries.length>250 ? `<div class="empty-row">Showing first 250 of ${entries.length} entries.</div>` : "");
  }

  function updateComparison() {
    const current=$("currentVersion").value, target=$("targetVersion").value;
    const result=$("compareResult");
    if(!current || !target){result.className="compare-result";result.textContent="Enter both versions to compare.";return;}
    const cmp=compareVersions(current,target);
    if(cmp===null){result.className="compare-result bad";result.textContent="Could not compare one or both version values.";return;}
    const currentBuild=$("currentBuild").value, targetBuild=$("targetBuild").value;
    let message=cmp<0 ? `${current} → ${target}: target version is newer.` : cmp>0 ? `${current} → ${target}: target version is older.` : `${current} and ${target}: versions are equal.`;
    if(currentBuild && targetBuild) message += ` Build ${currentBuild} → ${targetBuild}.`;
    result.className=`compare-result ${cmp<0?"good":cmp>0?"bad":""}`;
    result.textContent=message;
  }

  function populateForm(info) {
    $("appName").value=info.CFBundleDisplayName || info.CFBundleName || "";
    $("bundleId").value=info.CFBundleIdentifier || "";
    $("platform").value="iOS";
    $("minimumOS").value=info.MinimumOSVersion || "";
    $("currentVersion").value=info.CFBundleShortVersionString || "";
    $("currentBuild").value=info.CFBundleVersion ?? "";
    updateComparison();
  }

  async function inspect() {
    if(!state.file) return;
    if(typeof JSZip === "undefined"){setStatus("ZIP library did not load. Check your internet connection and reload.",true);return;}
    setStatus("Reading archive…");
    $("inspectBtn").disabled=true;
    try {
      const zip=await JSZip.loadAsync(state.file);
      state.zip=zip;
      const entries=Object.values(zip.files).filter(f=>!f.dir).map(f=>({name:f.name,size:"—",ref:f}));
      state.entries=entries;
      const plistEntry=entries.find(e=>/^Payload\/[^/]+\.app\/Info\.plist$/i.test(e.name));
      if(!plistEntry) throw new Error("No Payload/*.app/Info.plist found. This may not be a standard iOS IPA archive.");
      const raw=await plistEntry.ref.async("uint8array");
      if(raw[0]===0x62 && raw[1]===0x70 && raw[2]===0x6c && raw[3]===0x69)
        throw new Error("This IPA contains a binary Info.plist. This browser edition currently parses XML plists; convert the plist to XML before inspection.");
      const xml=new TextDecoder("utf-8").decode(raw);
      state.info=parsePlistXML(xml);
      for(const e of entries){
        const obj=e.ref;
        e.size=obj._data?.uncompressedSize != null ? humanSize(obj._data.uncompressedSize) : "—";
      }
      renderMetadata(state.info);
      renderEntries(entries);
      populateForm(state.info);
      $("downloadBtn").disabled=false;
      setStatus(`Inspected ${state.file.name}`);
    } catch(err) {
      setStatus(err.message || "Unable to inspect this IPA.",true);
      $("metadataGrid").innerHTML=`<div class="empty-state"><strong>Inspection unsuccessful</strong><small>${escapeHTML(err.message)}</small></div>`;
      $("downloadBtn").disabled=true;
    } finally {$("inspectBtn").disabled=false;}
  }

  function chooseFile(file) {
    if(!file) return;
    if(!file.name.toLowerCase().endsWith(".ipa") && file.type!=="application/zip"){
      setStatus("Please choose an .ipa or ZIP archive.",true);return;
    }
    state.file=file;state.zip=null;state.info={};
    $("fileChip").hidden=false;
    $("fileChip").textContent=`${file.name} · ${humanSize(file.size)}`;
    $("inspectBtn").disabled=false;
    $("downloadBtn").disabled=true;
    $("metadataGrid").innerHTML='<div class="empty-state"><span>▣</span><strong>Ready to inspect</strong><small>Choose “Inspect archive” to read the app metadata.</small></div>';
    $("entryList").innerHTML='<div class="empty-row">Inspect the archive to list its contents.</div>';
    $("archiveCount").textContent="Archive selected";
    setStatus("IPA selected");
  }

  function downloadMetadata() {
    const metadata={
      schemaVersion:"1.0",
      generatedAt:new Date().toISOString(),
      app:{
        name:$("appName").value.trim(),
        bundleIdentifier:$("bundleId").value.trim(),
        platform:$("platform").value.trim() || "iOS",
        minimumOSVersion:$("minimumOS").value.trim() || null
      },
      update:{
        fromVersion:$("currentVersion").value.trim() || null,
        fromBuild:$("currentBuild").value.trim() || null,
        toVersion:$("targetVersion").value.trim() || null,
        toBuild:$("targetBuild").value.trim() || null,
        releaseNotes:$("releaseNotes").value.trim()
      },
      sourceArchive:state.file ? {fileName:state.file.name,sizeBytes:state.file.size} : null,
      inspection:{
        bundleExecutable:state.info.CFBundleExecutable || null,
        bundlePackageType:state.info.CFBundlePackageType || null,
        archiveEntryCount:state.entries.length
      },
      notice:"Metadata only. This file does not contain an updated or signed IPA."
    };
    const blob=new Blob([JSON.stringify(metadata,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob), a=document.createElement("a");
    a.href=url;a.download="ipa-update-metadata.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  $("ipaFile").addEventListener("change",e=>chooseFile(e.target.files[0]));
  $("inspectBtn").addEventListener("click",inspect);
  $("clearBtn").addEventListener("click",()=>{
    state.file=null;state.zip=null;state.info={};state.entries=[];
    $("ipaFile").value="";$("fileChip").hidden=true;$("inspectBtn").disabled=true;$("downloadBtn").disabled=true;
    $("metadataGrid").innerHTML='<div class="empty-state"><span>▣</span><strong>No app metadata yet</strong><small>Upload and inspect an IPA to populate this panel.</small></div>';
    $("entryList").innerHTML='<div class="empty-row">Archive entries will appear here.</div>';
    $("entryCount").textContent="0 entries";$("archiveCount").textContent="No archive loaded";
    fields.forEach(id=>{if(id!=="targetVersion"&&id!=="targetBuild"&&id!=="platform")$(id).value="";});
    $("targetVersion").value="2.0";$("targetBuild").value="20";$("platform").value="iOS";
    $("compareResult").textContent="Inspect an IPA or enter version values to compare.";
    $("compareResult").className="compare-result";setStatus("Waiting for an IPA file");
  });
  ["currentVersion","targetVersion","currentBuild","targetBuild"].forEach(id=>$(id).addEventListener("input",updateComparison));
  $("downloadBtn").addEventListener("click",downloadMetadata);
  const dz=$("dropzone");
  ["dragenter","dragover"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add("drag");}));
  ["dragleave","drop"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove("drag");}));
  dz.addEventListener("drop",e=>chooseFile(e.dataTransfer.files[0]));
  dz.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("ipaFile").click();}});
})();