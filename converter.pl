#!/usr/bin/env perl
use strict;
use warnings;
use Archive::Zip qw(:ERROR_CODES);
my $ipa = shift or die "Usage: perl converter.pl app.ipa\n";
my $zip = Archive::Zip->new();
$zip->read($ipa) == AZ_OK or die "Could not read IPA archive\n";
my ($plist) = grep { m{^Payload/[^/]+\.app/Info\.plist$} } $zip->memberNames();
defined $plist or die "No Payload/*.app/Info.plist found\n";
my $member = $zip->memberNamed($plist);
my $bytes = $member->contents();
if ($bytes =~ /^bplist/) {
  die "Binary plist detected. Convert it to XML with plutil before parsing.\n";
}
print "Found XML Info.plist: $plist\n";
print "Use the browser app or Python helper for full metadata extraction.\n";
