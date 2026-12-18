
document.addEventListener("DOMContentLoaded", () => {

    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    const panel = document.getElementById("voicePanel");
    const toggle = document.getElementById("voiceToggle");
    const close = document.getElementById("closeVoice");
    const start = document.getElementById("startVoice");

    const status = document.getElementById("voiceStatus");
    const message = document.getElementById("voiceMessage");
    const transcript = document.getElementById("voiceTranscript");
    const animation = document.querySelector(".voice-circle");

    let recognition;
    let isListening = false;

    // Available portal pages
    const pages = [
        {
            names: ["home", "welcome", "dashboard"],
            url: "welcome.html",
            title: "Home"
        },
        {
            names: ["games", "game zone", "play games"],
            url: "games.html",
            title: "Games"
        },
        {
            names: ["profile", "my profile"],
            url: "profile.html",
            title: "My Profile"
        },
        {
            names: ["photos", "gallery", "pictures"],
            url: "photos.html",
            title: "Photos"
        },
        {
            names: ["attendance", "party attendance"],
            url: "attendance.html",
            title: "Attendance"
        },
        {
            names: ["events", "event page"],
            url: "events.html",
            title: "Events"
        },
        {
            names: ["assessment", "exam", "examination"],
            url: "assessment.html",
            title: "Assessment"
        },
        {
            names: ["weather", "weather report"],
            url: "weather.html",
            title: "Weather"
        },
        {
            names: ["employee master", "employee management"],
            url: "employee-master.html",
            title: "Employee Master"
        }
    ];

    // Open and close assistant
    toggle.addEventListener("click", () => {
        panel.classList.toggle("active");
    });

    close.addEventListener("click", () => {
        panel.classList.remove("active");
        stopListening();
    });

    // Speech response
    function speak(text) {
        if (!window.speechSynthesis) return;

        window.speechSynthesis.cancel();

        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = "en-IN";
        speech.rate = 1;
        speech.pitch = 1;

        window.speechSynthesis.speak(speech);
    }

    function setStatus(text) {
        status.textContent = text;
    }

    function stopListening() {
        if (recognition && isListening) {
            recognition.stop();
        }
        isListening = false;
        animation.classList.remove("listening");
        start.textContent = "🎤 Start Listening";
    }

    // Browser support check
    if (!SpeechRecognition) {
        start.disabled = true;
        message.textContent =
            "Voice recognition is not supported. Please use Chrome or Edge.";
        setStatus("Browser not supported");
        return;
    }

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    start.addEventListener("click", () => {
        if (isListening) {
            stopListening();
            return;
        }

        try {
            window.speechSynthesis?.cancel();
            recognition.start();
            isListening = true;
            animation.classList.add("listening");
            start.textContent = "⏹ Stop Listening";
            setStatus("Listening...");
            transcript.textContent = "Speak your command...";
        } catch (error) {
            setStatus("Unable to start microphone");
        }
    });

    recognition.onresult = (event) => {

        let finalCommand = "";
        let interimCommand = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
            const text = event.results[i][0].transcript;

            if (event.results[i].isFinal) {
                finalCommand += text;
            } else {
                interimCommand += text;
            }
        }

        transcript.textContent =
            finalCommand || interimCommand || "Listening...";

        if (finalCommand.trim()) {
            handleCommand(finalCommand.toLowerCase().trim());
        }
    };

    recognition.onend = () => {
        isListening = false;
        animation.classList.remove("listening");
        start.textContent = "🎤 Start Listening";

        if (status.textContent === "Listening...") {
            setStatus("Ready to assist you");
        }
    };

    recognition.onerror = (event) => {
        isListening = false;
        animation.classList.remove("listening");
        start.textContent = "🎤 Start Listening";

        if (event.error === "not-allowed") {
            setStatus("Microphone permission denied");
            message.textContent = "Please allow microphone access.";
        } else {
            setStatus("Voice recognition error: " + event.error);
        }
    };

    // Process voice commands
    function handleCommand(command) {

        transcript.textContent = command;

        // Remove common introductory words
        command = command
            .replace(/[.,!?]/g, "")
            .replace(/^(please|can you|could you|i want to)\s+/, "")
            .trim();

        // Back command
        if (
            command.includes("go back") ||
            command === "back" ||
            command === "previous page"
        ) {
            message.textContent = "Going back";
            speak("Going back");
            setTimeout(() => history.back(), 700);
            return;
        }

        // Scroll commands
        if (command.includes("scroll down")) {
            window.scrollBy({
                top: window.innerHeight * 0.7,
                behavior: "smooth"
            });
            respond("Scrolling down");
            return;
        }

        if (command.includes("scroll up")) {
            window.scrollBy({
                top: -window.innerHeight * 0.7,
                behavior: "smooth"
            });
            respond("Scrolling up");
            return;
        }

        if (command.includes("go to top")) {
            window.scrollTo({ top: 0, behavior: "smooth" });
            respond("Going to the top");
            return;
        }

        // Page navigation
        for (const page of pages) {

            const matched = page.names.some(name =>
                command === name ||
                command === "open " + name ||
                command === "go to " + name ||
                command === "show " + name
            );

            if (matched) {

                message.textContent = "Opening " + page.title;

                speak("Opening " + page.title);

                stopListening();

                setTimeout(() => {
                    window.location.assign(page.url);
                }, 900);

                return;
            }
        }

        respond("Sorry, I did not understand. Please try again.");
    }

    function respond(text) {
        message.textContent = text;
        speak(text);
    }

});
