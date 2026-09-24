document.getElementById("csvFile").addEventListener("change", (event) => {
	const fileInput = event.target;
	const extractButton = document.getElementById("extractButton");

	// Enable the button only if a file is selected and it has a .csv extension
	if (fileInput.files.length > 0 && fileInput.files[0].name.toLowerCase().endsWith(".csv")) {
		extractButton.disabled = false;
	} else {
		extractButton.disabled = true;
	}
});

document.getElementById("extractButton").addEventListener("click", () => {
	const fileInput = document.getElementById("csvFile");
	const file = fileInput.files[0];
	if (file) {
		const reader = new FileReader();
		reader.onload = (e) => {
			const text = e.target.result;
			const names = extractNamesFromCSV(text);
			if (names.length === 0) {
				alert("Nessun nominativo valido trovato nel CSV. Formato atteso: Numero;Cognome;Nome");
				return;
			}
			showProcessingAnimation(names);
			setTimeout(() => {
				const randomNames = getRandomNames(names, names.length);

				// Directly download the extracted names as a CSV
				downloadCSV(randomNames);

				// Hide the processing animation
				document.getElementById("processingAnimation").style.display =
					"none";
			}, 4 * 1000); // Duration of the animation
		};
		reader.readAsText(file);
	} else {
		alert("Please upload a CSV file.");
	}
});

function detectDelimiter(text) {
	// Excel in italiano esporta con ";" invece di ","
	const firstLines = text.split(/\r?\n/).slice(0, 5).join("\n");
	const semicolons = (firstLines.match(/;/g) || []).length;
	const commas = (firstLines.match(/,/g) || []).length;
	return semicolons >= commas ? ";" : ",";
}

function extractNamesFromCSV(text) {
	const delimiter = detectDelimiter(text.replace(/^\uFEFF/, ""));
	return text
		.replace(/^\uFEFF/, "")
		.split(/\r?\n/)
		.map((row) => {
			const [order, lastName, firstName] = row.split(delimiter).map((v) => (v || "").trim());

			// Ignora righe vuote, intestazioni o righe senza numero d'ordine valido
			if (!order || !lastName || !firstName || !/^\d+$/.test(order)) {
				return null;
			}

			return { order: parseInt(order, 10), lastName, firstName, name: `${lastName} ${firstName}` };
		})
		.filter((item) => item !== null);
}

function secureRandomInt(max) {
	// Intero uniforme in [0, max) usando crypto, senza bias da modulo
	const limit = Math.floor(0x100000000 / max) * max;
	const buf = new Uint32Array(1);
	do {
		crypto.getRandomValues(buf);
	} while (buf[0] >= limit);
	return buf[0] % max;
}

function getRandomNames(names, count) {
	// Fisher-Yates: ogni permutazione è equiprobabile
	const shuffled = [...names];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = secureRandomInt(i + 1);
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled.slice(0, count);
}

function csvField(value) {
	const str = String(value);
	return /[;"\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function downloadCSV(names) {
	// ";" + BOM UTF-8 così Excel in italiano lo apre in colonne e con gli accenti corretti
	const rows = [["Nuovo Ordine", "Ordine Originale", "Cognome", "Nome"]].concat(
		names.map(({ order, lastName, firstName }, index) => [index + 1, order, lastName, firstName])
	);
	const csvContent = rows.map((row) => row.map(csvField).join(";")).join("\r\n");
	const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8" });
	const url = URL.createObjectURL(blob);

	// Usa il nome del file originale con "_estratti" in coda
	const fileInput = document.getElementById("csvFile");
	const originalFileName = fileInput.files[0].name.replace(/\.csv$/i, "");
	const newFileName = `${originalFileName}_estratti.csv`;

	const link = document.createElement("a");
	link.setAttribute("href", url);
	link.setAttribute("download", newFileName);
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}

function showProcessingAnimation(names) {
	const processingAnimation = document.getElementById("processingAnimation");
	const nameElement = document.createElement("p");
	processingAnimation.innerHTML = "";
	processingAnimation.appendChild(nameElement);
	processingAnimation.style.display = "block";

	let index = 0;
	const interval = setInterval(() => {
		if (index < names.length) {
			nameElement.textContent = names[index].name;
			index++;
		} else {
			clearInterval(interval);
			processingAnimation.style.display = "none";
		}
	}, (4 * 1000) / names.length); // Change name every 200ms
}

window.addEventListener("beforeunload", (event) => {
	const confirmationMessage = "Sei sicuro di voler uscire? Le modifiche apportate potrebbero non essere salvate.";
	event.returnValue = confirmationMessage; // Standard for most browsers
	return confirmationMessage; // For some older browsers
});
