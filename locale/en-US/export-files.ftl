export-files-menu =
    .label = Export Files…
export-files-dialog =
    .title = Export Files
    .buttonlabelaccept = Choose Folder…
export-files-include-other-files =
    .label = Also export HTML snapshots and other files besides PDFs
export-files-include-software =
    .label = Include items of type Software
export-files-include-annotations =
    .label = Write Zotero annotations into the exported PDFs
export-files-layout = Items with several files:
export-files-layout-folders =
    .label = One folder per item, the files in it named after their titles
export-files-layout-flat =
    .label = All files side by side, named “Item - file title”
export-files-split-pdfs =
    .label = Split long PDFs into parts of whole pages
export-files-max-chars = Characters of text per part, at most:
export-files-headline = Export Files
export-files-running = Exporting files…
export-files-done =
    { $files ->
        [one] Exported 1 file to { $folder }.
       *[other] Exported { $files } files to { $folder }.
    }
export-files-nothing = No files to export.
export-files-split =
    { $files ->
        [one] 1 PDF was split into parts.
       *[other] { $files } PDFs were split into parts.
    }
export-files-unsplit =
    { $files ->
        [one] The text of 1 PDF could not be read, it was exported whole.
       *[other] The text of { $files } PDFs could not be read, they were exported whole.
    }
export-files-missing =
    { $files ->
        [one] 1 attachment has no local file and was skipped.
       *[other] { $files } attachments have no local file and were skipped.
    }
export-files-failed =
    { $files ->
        [one] 1 file could not be written.
       *[other] { $files } files could not be written.
    }
