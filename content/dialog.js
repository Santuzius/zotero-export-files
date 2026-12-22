// Options dialog of "Export Files…". Reads and returns the options through the object passed to `openDialog`.

var ExportFilesDialog = {
	init() {
		const { options } = window.arguments[0];
		document.getElementById("include-other-files").checked = options.includeOtherFiles;
		document.getElementById("include-software").checked = options.includeSoftware;
		document.getElementById("include-annotations").checked = options.includeAnnotations;
		document.getElementById("layout").value = options.layout;
		const split = document.getElementById("split-pdfs");
		const maxChars = document.getElementById("max-chars");
		split.checked = options.splitPDFs;
		maxChars.value = options.maxChars;
		maxChars.disabled = !split.checked;
		split.addEventListener("command", () => maxChars.disabled = !split.checked);
		document.addEventListener("dialogaccept", () => this.accept());
	},

	accept() {
		const io = window.arguments[0];
		io.options = {
			includeOtherFiles: document.getElementById("include-other-files").checked,
			includeSoftware: document.getElementById("include-software").checked,
			includeAnnotations: document.getElementById("include-annotations").checked,
			layout: document.getElementById("layout").value,
			splitPDFs: document.getElementById("split-pdfs").checked,
			maxChars: this.maxChars(),
		};
		io.accepted = true;
	},

	// The entered limit, or the previous one if the field holds no number of at least 1000.
	maxChars() {
		const value = parseInt(document.getElementById("max-chars").value, 10);
		return value >= 1000 ? value : window.arguments[0].options.maxChars;
	},
};
