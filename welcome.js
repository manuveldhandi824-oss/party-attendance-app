const SUPABASE_URL = "https://spugcjfgyhrxkdtefjdn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ";



const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

const LATITUDE = 17.3850;
const LONGITUDE = 78.4867;

// Weather description and emoji
function getWeatherInfo(code) {

    const weatherCodes = {
        0: ["Clear sky", "☀️"],
        1: ["Mainly clear", "🌤️"],
        2: ["Partly cloudy", "⛅"],
        3: ["Overcast", "☁️"],
        45: ["Fog", "🌫️"],
        48: ["Depositing rime fog", "🌫️"],
        51: ["Light drizzle", "🌦️"],
        53: ["Moderate drizzle", "🌦️"],
        55: ["Dense drizzle", "🌧️"],
        61: ["Slight rain", "🌧️"],
        63: ["Moderate rain", "🌧️"],
        65: ["Heavy rain", "🌧️"],
        71: ["Slight snowfall", "🌨️"],
        73: ["Moderate snowfall", "🌨️"],
        75: ["Heavy snowfall", "❄️"],
        80: ["Rain showers", "🌦️"],
        81: ["Moderate rain showers", "🌧️"],
        82: ["Violent rain showers", "⛈️"],
        95: ["Thunderstorm", "⛈️"],
        96: ["Thunderstorm with hail", "⛈️"],
        99: ["Heavy thunderstorm with hail", "⛈️"]
    };

    return weatherCodes[code] || ["Unknown weather", "🌤️"];
}


// ======================================
// FETCH LIVE WEATHER
// ======================================

async function getWarehouseWeather() {

    const apiURL =
        `https://api.open-meteo.com/v1/forecast` +
        `?latitude=${LATITUDE}` +
        `&longitude=${LONGITUDE}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,rain` +
        `&timezone=auto`;

    try {

        const response = await fetch(apiURL);

        if (!response.ok) {
            throw new Error("Weather API error: " + response.status);
        }

        const data = await response.json();

        const current = data.current;

        // Temperature
        document.getElementById("temperature").textContent =
            `${Math.round(current.temperature_2m)}°C`;

        // Weather condition
        const weatherInfo = getWeatherInfo(current.weather_code);

        document.getElementById("description").textContent =
            weatherInfo[0];

        document.getElementById("weatherEmoji").textContent =
            weatherInfo[1];

        // Humidity
        document.getElementById("humidity").textContent =
            `${current.relative_humidity_2m}%`;

        // Wind speed (API returns km/h here)
        document.getElementById("windSpeed").textContent =
            `${current.wind_speed_10m} km/h`;

        // Feels like temperature
        document.getElementById("feelsLike").textContent =
            `${Math.round(current.apparent_temperature)}°C`;

        // Precipitation
        document.getElementById("rainAmount").textContent =
            `${current.precipitation} mm`;

        // Location
        document.getElementById("weatherCity").textContent =
            "Hyderabad, India";

        // Updated time
        document.getElementById("weatherUpdated").textContent =
            "Updated: " +
            new Date().toLocaleTimeString();

        console.log("Live Open-Meteo weather:", data);

    }

    catch (error) {

        console.error("Weather loading failed:", error);

        document.getElementById("description").textContent =
            "Unable to load weather";

        document.getElementById("weatherUpdated").textContent =
            "Please try again";
    }
}


function updateGreeting() {
    const hour = new Date().getHours();

    let greeting = "Good Evening";

    if (hour >= 5 && hour < 12) {
        greeting = "Good Morning";
    } else if (hour >= 12 && hour < 17) {
        greeting = "Good Afternoon";
    } else if (hour >= 17 && hour < 21) {
        greeting = "Good Evening";
    } else {
        greeting = "Good Night";
    }

    document.getElementById("greetingText").innerHTML =
        `${greeting}<span class="wave"> ✨</span>`;
}




// intro screen

(() => {
    const intro = document.getElementById("lorhanIntro");

    if (!intro) return;

    let soundStarted = false;

    // Electronic cinematic startup sound
    function playLorhanSound() {
        if (soundStarted) return;
        soundStarted = true;

        const AudioContext =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContext) return;

        const ctx = new AudioContext();

        ctx.resume().then(() => {
            const now = ctx.currentTime;

            // Deep electronic bass
            const bass = ctx.createOscillator();
            const bassGain = ctx.createGain();

            bass.type = "sawtooth";
            bass.frequency.setValueAtTime(65, now);
            bass.frequency.exponentialRampToValueAtTime(
                130, now + 1.2
            );

            bassGain.gain.setValueAtTime(0, now);
            bassGain.gain.linearRampToValueAtTime(
                0.16, now + 0.2
            );
            bassGain.gain.exponentialRampToValueAtTime(
                0.001, now + 2
            );

            bass.connect(bassGain);
            bassGain.connect(ctx.destination);

            bass.start(now);
            bass.stop(now + 2);

            // Electronic startup notes
            [220, 330, 440, 660, 880].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                const start = now + 0.35 + i * 0.22;

                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, start);

                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(
                    0.09, start + 0.06
                );
                gain.gain.exponentialRampToValueAtTime(
                    0.001, start + 0.65
                );

                osc.connect(gain);
                gain.connect(ctx.destination);

                osc.start(start);
                osc.stop(start + 0.7);
            });
        });
    }

    // Start sound on first visitor interaction
    document.addEventListener(
        "pointerdown",
        playLorhanSound,
        { once: true }
    );

    // Automatically finish intro
    setTimeout(() => {
        intro.classList.add("finish");

        setTimeout(() => {
            intro.remove();
        }, 950);

    }, 4800);
})();



// Run when page opens
updateGreeting();

// Update automatically every minute
setInterval(updateGreeting, 60000);

// ======================================
// INITIAL WEATHER LOAD
// ======================================

getWarehouseWeather();

getWeatherInfo();

function openAdminLogin() {
    document.getElementById("adminPopup").classList.add("active");
}

function closeAdminLogin() {
    document.getElementById("adminPopup").classList.remove("active");
    document.getElementById("adminLoginForm").reset();
    document.getElementById("loginMessage").textContent = "";
}


document.getElementById("adminLoginForm").addEventListener("submit", async function(e) {

    e.preventDefault();

    const loginId = document.getElementById("loginId").value.trim();
    const password = document.getElementById("adminPassword").value;

    const message = document.getElementById("loginMessage");
    const loginBtn = this.querySelector('button[type="submit"]');

    message.textContent = "";
    loginBtn.disabled = true;
    loginBtn.textContent = "VERIFYING...";

    try {

        // Step 1: Validate Login ID and Password
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: loginId,
            password: password
        });

        if (error) throw error;

        // Step 2: Check Admin Role
        const { data: profile, error: profileError } = await supabaseClient
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .maybeSingle();

        if (profileError) throw profileError;

        if (!profile || profile.role !== "admin") {
            await supabaseClient.auth.signOut();
            throw new Error("Access denied. Admin account required.");
        }

        // Step 3: Successful Login
        message.style.color = "#75d99a";
        message.textContent = "Login successful! Redirecting...";

        // Step 4: Open Employee Master
        window.location.href = "employee-master.html";
       

    } catch (error) {

        message.style.color = "#ff7777";
        message.textContent = error.message === "Invalid login credentials"
            ? "Invalid Admin ID or Password."
            : error.message;

    } finally {

        loginBtn.disabled = false;
        loginBtn.textContent = "LOGIN";

    }

});

// Manual refresh
document.getElementById("refreshWeather")
    .addEventListener("click", getWarehouseWeather);


    


// Automatic refresh every 10 minutes
setInterval(
    getWarehouseWeather,
    10 * 60 * 1000
);

// voice assistant
