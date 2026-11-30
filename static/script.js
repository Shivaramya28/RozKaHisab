
// ---------------- HTML ELEMENTS ----------------

const languageSelect = document.getElementById("language");
const micButton = document.getElementById("micButton");
const stopButton = document.getElementById("stopButton");

const transcriptElement = document.getElementById("transcript");
const messageElement = document.getElementById("message");


// ---------------- SPEECH RECOGNITION ----------------

const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;

if (SpeechRecognition) {

    recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = function(event) {

        let transcript = "";

        for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript + " ";
        }

        transcript = transcript.trim();

        transcriptElement.textContent = transcript;

        const lastResult = event.results[event.results.length - 1];

        if (lastResult.isFinal) {
            processVoice(transcript);
        }
    };

    recognition.onerror = function(event) {

        if (event.error === "network") {
            messageElement.textContent =
                "Voice service unavailable. Please try again.";
        }
        else if (event.error === "not-allowed") {
            messageElement.textContent =
                "Please allow microphone access.";
        }
        else {
            messageElement.textContent =
                "Voice recognition error: " + event.error;
        }
    };

    recognition.onend = function() {
        micButton.disabled = false;
    };

} else {

    messageElement.textContent =
        "Speech recognition is not supported. Please use Chrome.";
}


// ---------------- START MICROPHONE ----------------

micButton.addEventListener("click", function() {

    if (!recognition) return;

    recognition.lang = languageSelect.value;

    transcriptElement.textContent = "";
    messageElement.textContent = "Listening...";

    micButton.disabled = true;

    try {
        recognition.start();
    } catch (error) {
        micButton.disabled = false;
        messageElement.textContent =
            "Microphone could not start. Please try again.";
    }

});


// ---------------- STOP MICROPHONE ----------------

stopButton.addEventListener("click", function() {

    if (recognition) {
        recognition.stop();
    }

    micButton.disabled = false;
});


// ---------------- PROCESS VOICE ----------------

async function processVoice(transcript) {

    messageElement.textContent = "Processing your details...";

    try {

        const response = await fetch("/process_voice", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                transcript: transcript,
                language: languageSelect.value
            })

        });

        const data = await response.json();

        if (!response.ok) {
            messageElement.textContent =
                data.error || "Unable to process your details.";
            speak(data.error || "Please try again.");
            return;
        }

        messageElement.textContent =
            "Your details have been saved successfully!";

        await loadSummary();
        await loadRecords();

        const currency = new Intl.NumberFormat(
            languageSelect.value,
            {
                maximumFractionDigits: 2
            }
        );

        const reply =
            "Your details have been saved. " +
            "Your working hours are " + data.hours + ". " +
            "Your total earnings are " +
            currency.format(data.earnings) + " rupees. " +
            "Your received payment is " +
            currency.format(data.received) + " rupees. " +
            "Your advance is " +
            currency.format(data.advance) + " rupees. " +
            "Your pending payment is " +
            currency.format(data.pending) + " rupees.";

        speak(reply);

    }

    catch (error) {

        messageElement.textContent =
            "Network error. Please check your Flask server.";

    }
}


// ---------------- TEXT TO SPEECH ----------------

function speak(text) {

    if (!("speechSynthesis" in window)) {
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = languageSelect.value;
    speech.rate = 0.9;
    speech.pitch = 1;

    window.speechSynthesis.speak(speech);
}


// ---------------- LOAD DASHBOARD ----------------

async function loadSummary() {

    try {

        const response = await fetch("/summary");
        const data = await response.json();

        document.getElementById("hours").textContent =
            data.hours;

        document.getElementById("earnings").textContent =
            "₹" + Number(data.earnings).toLocaleString("en-IN");

        document.getElementById("received").textContent =
            "₹" + Number(data.received).toLocaleString("en-IN");

        document.getElementById("advance").textContent =
            "₹" + Number(data.advance).toLocaleString("en-IN");

        document.getElementById("pending").textContent =
            "₹" + Number(data.pending).toLocaleString("en-IN");

    } catch (error) {
        console.log("Unable to load summary", error);
    }
}


// ---------------- LOAD PREVIOUS RECORDS ----------------

async function loadRecords() {

    try {

        const response = await fetch("/records");
        const records = await response.json();

        const tbody = document.getElementById("recordsBody");

        tbody.innerHTML = "";

        records.forEach(record => {

            const row = document.createElement("tr");

            const values = [
                record.work_date,
                record.hours,
                "₹" + record.earnings,
                "₹" + record.received,
                "₹" + record.advance,
                "₹" + record.pending
            ];

            values.forEach(value => {

                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);

            });

            tbody.appendChild(row);

        });

    } catch (error) {
        console.log("Unable to load records", error);
    }
}


// ---------------- REFRESH BUTTON ----------------

document.getElementById("refreshButton")
    .addEventListener("click", function() {

        loadSummary();
        loadRecords();

    });


// ---------------- INITIAL LOAD ----------------

loadSummary();
loadRecords();
