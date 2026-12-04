<?php
// Optional PHP helper: inspect the ZIP listing and locate Info.plist.
// Requires PHP ZipArchive. It does not modify or re-sign the IPA.
if ($argc < 2) {
    fwrite(STDERR, "Usage: php converter.php app.ipa\n");
    exit(1);
}
$zip = new ZipArchive();
if ($zip->open($argv[1]) !== TRUE) {
    fwrite(STDERR, "Could not open IPA archive\n");
    exit(1);
}
$found = null;
for ($i = 0; $i < $zip->numFiles; $i++) {
    $name = $zip->getNameIndex($i);
    if (preg_match('~^Payload/[^/]+\\.app/Info\\.plist$~', $name)) {
        $found = $name;
        break;
    }
}
if ($found === null) {
    fwrite(STDERR, "No Payload/*.app/Info.plist found\n");
    exit(1);
}
echo "Found Info.plist: " . $found . PHP_EOL;
$zip->close();
