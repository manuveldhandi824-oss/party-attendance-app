// ======================================
// OPEN-METEO WEATHER API
// ======================================

// Hyderabad warehouse coordinates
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

// Run when page opens
updateGreeting();

// Update automatically every minute
setInterval(updateGreeting, 60000);

// ======================================
// INITIAL WEATHER LOAD
// ======================================

getWarehouseWeather();

getWeatherInfo();


// Manual refresh
document.getElementById("refreshWeather")
    .addEventListener("click", getWarehouseWeather);


// Automatic refresh every 10 minutes
setInterval(
    getWarehouseWeather,
    10 * 60 * 1000
);
