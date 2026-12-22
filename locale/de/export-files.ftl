export-files-menu =
    .label = Dateien exportieren…
export-files-dialog =
    .title = Dateien exportieren
    .buttonlabelaccept = Ordner wählen…
export-files-include-other-files =
    .label = Neben PDFs auch HTML-Snapshots und andere Dateien exportieren
export-files-include-software =
    .label = Einträge vom Typ Software einbeziehen
export-files-include-annotations =
    .label = Zotero-Annotationen in die exportierten PDFs schreiben
export-files-layout = Einträge mit mehreren Dateien:
export-files-layout-folders =
    .label = Ein Ordner pro Eintrag, die Dateien darin nach ihrem Titel benannt
export-files-layout-flat =
    .label = Alle Dateien nebeneinander, benannt „Eintrag - Dateititel“
export-files-split-pdfs =
    .label = Lange PDFs in Teile aus ganzen Seiten aufteilen
export-files-max-chars = Höchstens so viele Zeichen Text pro Teil:
export-files-headline = Dateien exportieren
export-files-running = Dateien werden exportiert…
export-files-done =
    { $files ->
        [one] 1 Datei nach { $folder } exportiert.
       *[other] { $files } Dateien nach { $folder } exportiert.
    }
export-files-nothing = Keine Dateien zum Exportieren.
export-files-split =
    { $files ->
        [one] 1 PDF wurde in Teile aufgeteilt.
       *[other] { $files } PDFs wurden in Teile aufgeteilt.
    }
export-files-unsplit =
    { $files ->
        [one] Der Text von 1 PDF ließ sich nicht lesen, es wurde ganz exportiert.
       *[other] Der Text von { $files } PDFs ließ sich nicht lesen, sie wurden ganz exportiert.
    }
export-files-missing =
    { $files ->
        [one] 1 Anhang hat keine lokale Datei und wurde übersprungen.
       *[other] { $files } Anhänge haben keine lokale Datei und wurden übersprungen.
    }
export-files-failed =
    { $files ->
        [one] 1 Datei konnte nicht geschrieben werden.
       *[other] { $files } Dateien konnten nicht geschrieben werden.
    }
