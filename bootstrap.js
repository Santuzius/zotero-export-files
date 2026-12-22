// Adds "Export Files…" to the File menu, below "Export PDFs…", and to the end of the context menu of the items list. It copies the files attached to the selected items into a folder of the user's choice and names them after the items and the attachment titles instead of keeping the stored file names.
//
// An item with one exported file gives "<item name>.<ext>". An item with several gives a folder "<item name>" holding "<attachment title>.<ext>", or, with the flat layout, files "<item name> - <attachment title>.<ext>". The item name follows Zotero's file renaming format, except for software (its title) and web pages ("<website title> - <title>"), where ":" and "/" become " - ". In attachment titles they become "_". Other characters that file names cannot hold are removed, as Zotero does when it renames files.
//
// With "split PDFs" on, a PDF whose text is longer than the set number of characters is split into parts of whole pages, each within that number, so it counts as several files of its item: "Part 1 of 2 (pp. 1-256).pdf" and so on, preceded by the attachment title if the item has several attachments. Zotero's PDF worker measures the text and removes the pages, on a copy, so the stored file and its annotations stay as they are. The plugin reaches the worker through its internal methods `_enqueue` and `_query` (xpcom/pdfWorker/manager.js), as Zotero offers these actions publicly only for the stored file. Zotero 10 prefixes the worker's actions with "pdf.", earlier versions have the same actions without it.
//
// The context menu entry goes to the end of the menu because Zotero addresses its own entries of that menu by position (zoteroPane.js, `buildItemContextMenu`).

const FTL = "export-files.ftl";
const PREF_PREFIX = "extensions.exportFiles.";
const DIALOG_URL = "chrome://export-files/content/dialog.xhtml";
const FILE_POPUP_ID = "menu_FilePopup";
const FILE_ANCHOR_ID = "menu_export_files";
const FILE_MENU_ID = "export-files-file-menu";
const ITEM_POPUP_ID = "zotero-itemmenu";
const ITEM_SEPARATOR_ID = "export-files-separator";
const ITEM_MENU_ID = "export-files-item-menu";
// Leaves room below the usual limit of 255 bytes for " (2)" and the extension.
const MAX_NAME_BYTES = 200;

let chromeHandle = null;

function loadOptions() {
	return {
		includeOtherFiles: Zotero.Prefs.get(PREF_PREFIX + "includeOtherFiles", true),
		includeSoftware: Zotero.Prefs.get(PREF_PREFIX + "includeSoftware", true),
		includeAnnotations: Zotero.Prefs.get(PREF_PREFIX + "includeAnnotations", true),
		layout: Zotero.Prefs.get(PREF_PREFIX + "layout", true),
		splitPDFs: Zotero.Prefs.get(PREF_PREFIX + "splitPDFs", true),
		maxChars: Zotero.Prefs.get(PREF_PREFIX + "maxChars", true),
	};
}

function saveOptions(options) {
	for (const [key, value] of Object.entries(options)) {
		Zotero.Prefs.set(PREF_PREFIX + key, value, true);
	}
}

// Cuts a name to MAX_NAME_BYTES in UTF-8 without splitting a character.
function fitName(name) {
	const encoder = new TextEncoder();
	const chars = Array.from(name);
	while (encoder.encode(chars.join("")).length > MAX_NAME_BYTES) chars.pop();
	return chars.join("").trim();
}

function cleanName(text, separator) {
	return Zotero.File.getValidFileName(text.replace(/\s*[:/\\]\s*/g, separator)).trim();
}

function itemName(item) {
	const title = item.getField("title");
	let name;
	if (item.itemType == "computerProgram") {
		name = cleanName(title, " - ");
	}
	else if (item.itemType == "webpage") {
		name = [item.getField("websiteTitle"), title].filter(Boolean).map(text => cleanName(text, " - ")).join(" - ");
	}
	else {
		name = Zotero.Attachments.getFileBaseNameFromItem(item);
	}
	return fitName(name || cleanName(title, " - ") || item.key);
}

function attachmentName(attachment, path) {
	const name = cleanName(attachment.getField("title"), "_") || splitExtension(PathUtils.filename(path)).base;
	return fitName(name);
}

function splitExtension(fileName) {
	const match = /^(.+)\.([^.]+)$/.exec(fileName);
	return match ? { base: match[1], ext: match[2] } : { base: fileName, ext: "" };
}

// The extension of the stored file, left out if the name already ends with it (an attachment titled "README.md" stored as Markdown).
function withExtension(base, ext) {
	if (!ext || base.toLowerCase().endsWith("." + ext.toLowerCase())) return base;
	return base + "." + ext;
}

function pdfWorkerQuery(action, data, transfer) {
	const prefix = parseInt(Zotero.version) >= 10 ? "pdf." : "";
	return Zotero.PDFWorker._enqueue(() => Zotero.PDFWorker._query(prefix + action, data, transfer));
}

// A copy of the bytes as a fresh ArrayBuffer, since the worker takes over the buffers it is sent.
function bufferOf(bytes) {
	return new Uint8Array(bytes).buffer;
}

// The page ranges [first, last] (0-based) of the parts of a PDF, each with at most `maxChars` characters of text unless a single page has more, as one range if the whole text fits.
async function pageRanges(bytes, maxChars) {
	const { text, totalPages } = await pdfWorkerQuery("getFulltext", { buf: bufferOf(bytes) });
	if (text.length <= maxChars) return [[0, totalPages - 1]];

	// The worker separates the pages of the text with form feeds. If their number does not match, every page gets the average length.
	let lengths = text.split("\f").map(page => page.length);
	if (lengths.length != totalPages) lengths = new Array(totalPages).fill(text.length / totalPages);

	const ranges = [];
	let first = 0;
	let chars = 0;
	for (const [page, length] of lengths.entries()) {
		if (page > first && chars + length > maxChars) {
			ranges.push([first, page - 1]);
			first = page;
			chars = 0;
		}
		chars += length;
	}
	ranges.push([first, totalPages - 1]);
	return ranges;
}

function partLabel(part) {
	const [first, last] = part.pages;
	const pages = first == last ? `p. ${first + 1}` : `pp. ${first + 1}-${last + 1}`;
	return `Part ${part.index} of ${part.count} (${pages})`;
}

// The name of an exported file within its item: the attachment title, for a part of a PDF followed by the part label, or the label alone if the item has only this attachment.
function childName(file, attachmentCount) {
	const title = attachmentName(file.attachment, file.path);
	if (!file.part) return title;
	if (attachmentCount == 1) return partLabel(file.part);
	return fitName(`${title} - ${partLabel(file.part)}`);
}

function isExportable(attachment, options) {
	if (!attachment.isFileAttachment() || attachment.isEmbeddedImageAttachment()) return false;
	return attachment.isPDFAttachment() || options.includeOtherFiles;
}

// The attachments to export, grouped by their parent item. Selected attachments without a parent each form a group without parent.
function exportGroups(items, options) {
	const groups = new Map();
	const add = (parent, attachment) => {
		if (!isExportable(attachment, options)) return;
		if (parent?.itemType == "computerProgram" && !options.includeSoftware) return;
		const key = parent ? parent.id : "attachment " + attachment.id;
		if (!groups.has(key)) groups.set(key, { parent, attachments: [] });
		const group = groups.get(key);
		if (!group.attachments.includes(attachment)) group.attachments.push(attachment);
	};
	for (const item of items) {
		if (item.isRegularItem()) {
			for (const id of item.getAttachments()) add(item, Zotero.Items.get(id));
		}
		else if (item.isAttachment()) {
			add(item.parentItem || null, item);
		}
	}
	return [...groups.values()];
}

function hasFileAttachment(items) {
	return items.some(item => {
		if (item.isRegularItem()) return item.getAttachments().some(id => Zotero.Items.get(id).isFileAttachment());
		return item.isFileAttachment() && !item.isEmbeddedImageAttachment();
	});
}

// A path in `dir` that neither exists nor was handed out before, with " (2)", " (3)" and so on before the extension where needed.
async function uniquePath(dir, base, ext, taken) {
	for (let n = 1; ; n++) {
		const name = withExtension(n == 1 ? base : `${base} (${n})`, ext);
		const path = PathUtils.join(dir, name);
		if (!taken.has(path.toLowerCase()) && !(await IOUtils.exists(path))) {
			taken.add(path.toLowerCase());
			return path;
		}
	}
}

// The target paths of one group, in the order of `files`.
async function targetPaths(group, files, folder, options, taken) {
	const paths = [];
	if (!group.parent) {
		for (const file of files) {
			const title = attachmentName(file.attachment, file.path);
			const name = file.part ? fitName(`${title} - ${partLabel(file.part)}`) : title;
			paths.push(await uniquePath(folder, name, file.ext, taken));
		}
		return paths;
	}
	const name = itemName(group.parent);
	if (files.length == 1) return [await uniquePath(folder, name, files[0].ext, taken)];
	const attachmentCount = new Set(files.map(file => file.attachment)).size;
	if (options.layout == "flat") {
		for (const file of files) {
			paths.push(await uniquePath(folder, fitName(`${name} - ${childName(file, attachmentCount)}`), file.ext, taken));
		}
		return paths;
	}
	const dir = await uniquePath(folder, name, "", taken);
	for (const file of files) {
		paths.push(await uniquePath(dir, childName(file, attachmentCount), file.ext, taken));
	}
	return paths;
}

// The bytes the parts of a PDF are cut from: the stored file, or with annotations a copy that has them written in.
async function sourceBytes(file, options) {
	if (!options.includeAnnotations) return IOUtils.read(file.path);
	const temp = PathUtils.join(PathUtils.tempDir, `export-files-${file.attachment.key}.pdf`);
	try {
		await Zotero.PDFWorker.export(file.attachment.id, temp, true);
		return await IOUtils.read(temp);
	}
	finally {
		await IOUtils.remove(temp, { ignoreAbsent: true });
	}
}

async function writePart(bytes, part, target) {
	const pageIndexes = [];
	for (let page = 0; page < part.pageCount; page++) {
		if (page < part.pages[0] || page > part.pages[1]) pageIndexes.push(page);
	}
	const { buf } = await pdfWorkerQuery("deletePages", { buf: bufferOf(bytes), pageIndexes });
	await IOUtils.write(target, new Uint8Array(buf), { mode: "create" });
}

// The files to write for one attachment: the file itself, or its parts if it is a PDF that needs splitting.
async function filesOf(attachment, path, options, result) {
	const file = { attachment, path, ext: splitExtension(PathUtils.filename(path)).ext };
	if (!options.splitPDFs || !attachment.isPDFAttachment()) return [file];
	let ranges;
	try {
		ranges = await pageRanges(await IOUtils.read(path), options.maxChars);
	}
	catch (e) {
		Zotero.logError(e);
		result.unsplit++;
		return [file];
	}
	if (ranges.length == 1) return [file];
	result.split++;
	const pageCount = ranges.at(-1)[1] + 1;
	return ranges.map((pages, i) => ({ ...file, part: { index: i + 1, count: ranges.length, pages, pageCount } }));
}

async function exportFiles(items, folder, options, onProgress) {
	const result = { written: 0, missing: 0, failed: 0, split: 0, unsplit: 0 };
	const taken = new Set();
	const groups = exportGroups(items, options);
	for (const [groupIndex, group] of groups.entries()) {
		const files = [];
		for (const attachment of group.attachments) {
			const path = await attachment.getFilePathAsync();
			if (path) files.push(...await filesOf(attachment, path, options, result));
			else result.missing++;
		}
		if (files.length) {
			const targets = await targetPaths(group, files, folder, options, taken);
			// The bytes each split PDF is cut from, read once for all its parts.
			const sources = new Map();
			for (const [i, file] of files.entries()) {
				try {
					await IOUtils.makeDirectory(PathUtils.parent(targets[i]), { ignoreExisting: true });
					if (file.part) {
						if (!sources.has(file.attachment.id)) sources.set(file.attachment.id, sourceBytes(file, options));
						await writePart(await sources.get(file.attachment.id), file.part, targets[i]);
					}
					else if (options.includeAnnotations && file.attachment.isPDFAttachment()) {
						await Zotero.PDFWorker.export(file.attachment.id, targets[i], true);
					}
					else {
						await IOUtils.copy(file.path, targets[i]);
					}
					result.written++;
				}
				catch (e) {
					Zotero.logError(e);
					result.failed++;
				}
			}
		}
		onProgress((groupIndex + 1) / groups.length);
	}
	return result;
}

// Replaces the progress window with a message that stays until the user clicks OK.
async function showResult(window, progress, result, folder) {
	const l10n = window.document.l10n;
	const lines = [];
	if (result.written) lines.push(await l10n.formatValue("export-files-done", { files: result.written, folder }));
	else lines.push(await l10n.formatValue("export-files-nothing"));
	if (result.split) lines.push(await l10n.formatValue("export-files-split", { files: result.split }));
	if (result.unsplit) lines.push(await l10n.formatValue("export-files-unsplit", { files: result.unsplit }));
	if (result.missing) lines.push(await l10n.formatValue("export-files-missing", { files: result.missing }));
	if (result.failed) lines.push(await l10n.formatValue("export-files-failed", { files: result.failed }));
	progress.close();
	Services.prompt.alert(window, await l10n.formatValue("export-files-headline"), lines.join("\n"));
}

async function onCommand(event) {
	const window = event.currentTarget.ownerGlobal;
	const items = window.ZoteroPane.getSelectedItems();
	const io = { options: loadOptions(), accepted: false };
	window.openDialog(DIALOG_URL, "", "chrome,modal,centerscreen", io);
	if (!io.accepted) return;
	saveOptions(io.options);

	const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
	const picker = new FilePicker();
	picker.init(window, await window.document.l10n.formatValue("export-files-headline"), picker.modeGetFolder);
	const lastFolder = Zotero.Prefs.get(PREF_PREFIX + "lastFolder", true);
	if (lastFolder) picker.displayDirectory = lastFolder;
	if (await picker.show() != picker.returnOK) return;
	const folder = picker.file;
	Zotero.Prefs.set(PREF_PREFIX + "lastFolder", folder, true);

	const l10n = window.document.l10n;
	const progress = new Zotero.ProgressWindow({ closeOnClick: false });
	progress.changeHeadline(await l10n.formatValue("export-files-headline"));
	const bar = new progress.ItemProgress("attachmentPDF", await l10n.formatValue("export-files-running"));
	progress.show();
	let result;
	try {
		result = await exportFiles(items, folder, io.options, fraction => bar.setProgress(Math.round(100 * fraction)));
	}
	catch (e) {
		progress.close();
		throw e;
	}
	await showResult(window, progress, result, folder);
}

function onItemPopupShowing(event) {
	// Submenus bubble their popupshowing events up to this popup.
	if (event.target !== event.currentTarget) return;
	const window = event.currentTarget.ownerGlobal;
	const items = window.ZoteroPane.getSelectedItems();
	const show = !items.some(item => item.isAnnotation()) && hasFileAttachment(items);
	window.document.getElementById(ITEM_MENU_ID).hidden = !show;
	window.document.getElementById(ITEM_SEPARATOR_ID).hidden = !show;
}

function onFilePopupShowing(event) {
	if (event.target !== event.currentTarget) return;
	const window = event.currentTarget.ownerGlobal;
	const inLibrary = window.Zotero_Tabs.selectedType == "library";
	window.document.getElementById(FILE_MENU_ID).hidden = !(inLibrary && hasFileAttachment(window.ZoteroPane.getSelectedItems()));
}

function menuItem(doc, id) {
	const item = doc.createXULElement("menuitem");
	item.id = id;
	item.setAttribute("data-l10n-id", "export-files-menu");
	item.addEventListener("command", event => onCommand(event).catch(e => Zotero.logError(e)));
	return item;
}

function addMenuItems(window) {
	const doc = window.document;
	if (doc.getElementById(FILE_MENU_ID)) return;

	const filePopup = doc.getElementById(FILE_POPUP_ID);
	const anchor = doc.getElementById(FILE_ANCHOR_ID);
	if (filePopup && anchor) {
		anchor.after(menuItem(doc, FILE_MENU_ID));
		filePopup.addEventListener("popupshowing", onFilePopupShowing);
	}

	const itemPopup = doc.getElementById(ITEM_POPUP_ID);
	if (itemPopup) {
		const separator = doc.createXULElement("menuseparator");
		separator.id = ITEM_SEPARATOR_ID;
		const item = menuItem(doc, ITEM_MENU_ID);
		item.classList.add("menuitem-iconic", "zotero-menuitem-export");
		itemPopup.append(separator, item);
		itemPopup.addEventListener("popupshowing", onItemPopupShowing);
	}
}

function removeMenuItems(window) {
	const doc = window.document;
	doc.getElementById(FILE_POPUP_ID)?.removeEventListener("popupshowing", onFilePopupShowing);
	doc.getElementById(ITEM_POPUP_ID)?.removeEventListener("popupshowing", onItemPopupShowing);
	for (const id of [FILE_MENU_ID, ITEM_SEPARATOR_ID, ITEM_MENU_ID]) {
		doc.getElementById(id)?.remove();
	}
}

function onMainWindowLoad({ window }) {
	window.MozXULElement.insertFTLIfNeeded(FTL);
	addMenuItems(window);
}

function onMainWindowUnload({ window }) {
	removeMenuItems(window);
	window.document.querySelector(`link[href="${FTL}"]`)?.remove();
}

function startup({ rootURI }) {
	const aomStartup = Cc["@mozilla.org/addons/addon-manager-startup;1"].getService(Ci.amIAddonManagerStartup);
	chromeHandle = aomStartup.registerChrome(Services.io.newURI(rootURI + "manifest.json"), [["content", "export-files", "content/"]]);
	// Windows that were open before the plugin started get no onMainWindowLoad call.
	for (const window of Zotero.getMainWindows()) {
		onMainWindowLoad({ window });
	}
}

function shutdown(data, reason) {
	if (reason == APP_SHUTDOWN) return;
	for (const window of Zotero.getMainWindows()) {
		onMainWindowUnload({ window });
	}
	chromeHandle?.destruct();
	chromeHandle = null;
}

function install() {}
function uninstall() {}
