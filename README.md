# Export Files for Zotero

Zotero's "Export PDFs…" copies the PDFs of the selected items into one folder under their stored file names. This plugin adds "Export Files…", which also takes HTML snapshots and other files on request, puts the files of an item with several attachments into a folder of their own, and names the files after the items and the attachment titles. Titles can be edited in Zotero, so the names can be fixed before exporting.

Typical use: handing in the cited sources together with a thesis, or uploading them to a plagiarism checker.

## Installation

1. Download `zotero-export-files.xpi` from the [latest release](https://github.com/Santuzius/zotero-export-files/releases/latest).
2. In Zotero, open Tools → Plugins, click the gear icon and choose "Install Plugin From File…".

Works with Zotero 7 and later.

## Usage

1. Select the items, for example all items of a collection, and choose **Export Files…** from the context menu or from the File menu.
2. Choose the options, then click **Choose Folder…** and pick the target folder:
   - **Also export HTML snapshots and other files besides PDFs**, off by default
   - **Include items of type Software**, on by default
   - **Write Zotero annotations into the exported PDFs**, as "Export PDFs…" does, off by default
   - **Items with several files**: one folder per item with the files named after their titles (default), or all files side by side, named "Item - file title"
   - **Split long PDFs into parts of whole pages**, off by default, with the most characters of text per part, 800 000 by default. Plagiarism checkers can limit the size of a source document, PlagAware for example to 1 000 000 characters.

The dialog remembers the last choices. The menu is in English and German, following Zotero's language.

## File names

| Item | One file | Several files, one folder per item | Several files, side by side |
|---|---|---|---|
| Book, article and other types | `Davison and Hinkley - 1997 - Bootstrap Methods and their Application.pdf` | `Hyndman et al. - 2026 - Forecasting Principles and Practice, the Pythonic Way/Chapter 2.pdf` | `Hyndman et al. - 2026 - Forecasting Principles and Practice, the Pythonic Way - Chapter 2.pdf` |
| Software: the title | `DataDog - toto.pdf` | `DataDog - toto/README.md.html` | `DataDog - toto - README.md.html` |
| Web page: website title and title | `Open-Meteo.com - Historical Forecast API.html` | `Open-Meteo.com - Historical Forecast API/Snapshot.html` | `Open-Meteo.com - Historical Forecast API - Snapshot.html` |

- The item name of books, articles and all other types except software and web pages follows Zotero's file renaming format (Settings → General → Customize Filename Format), so a single PDF gets the name Zotero gives it when renaming.
- In the titles of software and web pages, ":" and "/" become " - ", in attachment titles "_". Other characters that file names cannot hold are removed, as Zotero does when it renames files.
- The extension of the stored file is added unless the title already ends with it.
- The parts of a split PDF count as several files of their item, named `Part 1 of 2 (pp. 1-256).pdf` and so on, after the attachment title if the item has several attachments. Zotero's PDF worker measures the text, so the count can differ slightly from the checker's. The stored file and its annotations stay unchanged.
- If a name is taken, " (2)", " (3)" and so on are added. Existing files are never overwritten.
- Attachments without a local file, for example ones not yet downloaded, are skipped and counted in the message at the end. Links to URLs are not files and are left out.

## Building

```
./build.sh
```

writes `zotero-export-files.xpi` next to the script.

## License

MIT, see [LICENSE](LICENSE).
