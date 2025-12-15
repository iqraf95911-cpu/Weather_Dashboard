// Global variables
const API_KEY = '49c2d3ee62965d21d76b3929e701750b'; // Replace with your actual API key
let currentUnit = 'metric';
let map = null;
let currentLocation = null;

// DOM Elements
const elements = {
  // Search Elements
  cityInput: document.getElementById('cityInput'),
  searchBtn: document.getElementById('searchBtn'),
  locationBtn: document.getElementById('locationBtn'),
  unitBtns: document.querySelectorAll('.unit-btn'),
  
  // Weather Display Elements
  weatherResult: document.getElementById('weatherResult'),
  cityName: document.getElementById('cityName'),
  currentDate: document.getElementById('currentDate'),
  weatherIcon: document.getElementById('weatherIcon'),
  temperature: document.getElementById('temperature'),
  description: document.getElementById('description'),
  feelsLike: document.getElementById('feelsLike'),
  humidity: document.getElementById('humidity'),
  windSpeed: document.getElementById('windSpeed'),
  pressure: document.getElementById('pressure'),
  
  // Air Quality Elements
  airQualitySection: document.getElementById('airQualitySection'),
  aqiValue: document.getElementById('aqiValue'),
  aqiCategory: document.getElementById('aqiCategory'),
  
  // UV Index Elements
  uvIndexSection: document.getElementById('uvIndexSection'),
  uvIndex: document.getElementById('uvIndex'),
  uvCategory: document.getElementById('uvCategory'),
  
  // Forecast Elements
  hourlyForecast: document.getElementById('hourlyForecast'),
  hourlyContainer: document.getElementById('hourlyContainer'),
  dailyForecast: document.getElementById('dailyForecast'),
  forecastCards: document.getElementById('forecastCards'),
  
  // Map Elements
  weatherMapSection: document.getElementById('weatherMapSection'),
  mapElement: document.getElementById('map'),
  
  // Alert Elements
  weatherAlerts: document.getElementById('weatherAlerts'),
  alertsContainer: document.getElementById('alertsContainer'),
  
  // UI Elements
  loadingOverlay: document.getElementById('loadingOverlay'),
  errorModal: document.getElementById('errorModal'),
  errorMessage: document.getElementById('errorMessage'),
  closeBtn: document.querySelector('.close-btn'),
  favoriteBtn: document.getElementById('favoriteBtn'),
  navBtns: document.querySelectorAll('.nav-btn'),
  themeToggle: document.getElementById('themeToggle')
};

// Global state
const appState = {
  currentCity: null,
  currentWeather: null,
  forecast: null,
  unit: 'metric',
  theme: 'light'
};

// Initialize the application
function init() {
  console.log('Initializing application...');
  
  try {
    // Set current date
    updateCurrentDate();
    
    // Load saved preferences
    loadPreferences();
    
    // Set up event listeners
    setupEventListeners();
    
    // Initialize dashboard tabs
    initDashboardTabs();
    
    // Check for geolocation permission
    if ('geolocation' in navigator) {
      console.log('Geolocation is supported, getting current location...');
      getCurrentLocation();
    } else {
      console.log('Geolocation not supported, defaulting to London...');
      // Default to a popular city if geolocation is not available
      getWeatherByCity('London');
    }
    
    // Register service worker for PWA
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { scope: '/' })
          .then(registration => {
            console.log('ServiceWorker registration successful with scope: ', registration.scope);
          })
          .catch(err => {
            console.error('ServiceWorker registration failed: ', err);
          });
      });
    }
    
    console.log('Application initialized');
  } catch (error) {
    console.error('Error initializing application:', error);
    showError('Failed to initialize the application. Please try refreshing the page.');
  }
}

// Initialize dashboard tabs
function initDashboardTabs() {
  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;
      
      // Update active tab
      document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Show corresponding section
      document.querySelectorAll('.dashboard-section').forEach(section => {
        section.classList.remove('active');
      });
      document.querySelector(`[data-section="${tabId}"]`).classList.add('active');
      
      // If map tab is selected, update map size
      if (tabId === 'maps' && map) {
        setTimeout(() => {
          map.invalidateSize();
        }, 300);
      }
    });
  });
  
  // Forecast tabs
  document.querySelectorAll('.forecast-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const forecastType = tab.dataset.forecast;
      
      // Update active tab
      document.querySelectorAll('.forecast-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Show corresponding forecast
      document.querySelectorAll('.forecast-container').forEach(container => {
        container.classList.remove('active');
      });
      document.getElementById(`${forecastType}Forecast`).classList.add('active');
    });
  });
  
  // Map layer buttons
  document.querySelectorAll('.map-layer-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const layer = btn.dataset.layer;
      // Update active layer button
      document.querySelectorAll('.map-layer-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      // Update map layer (implementation depends on your map setup)
      updateMapLayer(layer);
    });
  });
}


// Set up all event listeners
function setupEventListeners() {
  // Search functionality
  elements.searchBtn.addEventListener('click', handleSearch);
  elements.cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
  });
  
  // Location button
  elements.locationBtn.addEventListener('click', getCurrentLocation);
  
  // Unit toggle
  elements.unitBtns.forEach(btn => {
    btn.addEventListener('click', () => toggleUnits(btn.dataset.unit));
  });
  
  // Navigation
  elements.navBtns.forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.section));
  });
  
  // Theme toggle
  elements.themeToggle.addEventListener('change', toggleTheme);
  
  // Error modal close button
  elements.closeBtn.addEventListener('click', () => {
    elements.errorModal.classList.remove('show');
  });
  
  // Close modal when clicking outside
  window.addEventListener('click', (e) => {
    if (e.target === elements.errorModal) {
      elements.errorModal.classList.remove('show');
    }
  });
  
  // Favorite button
  elements.favoriteBtn.addEventListener('click', toggleFavorite);
}

// Handle search functionality
function handleSearch() {
  const city = elements.cityInput.value.trim();
  if (city) {
    getWeatherByCity(city);
  } else {
    showError('Please enter a city name');
  }
}

// Get weather data by city name
async function getWeatherByCity(city) {
  showLoading(true);
  
  try {
    // Fetch current weather, forecast, air quality, and UV index in parallel
    const [currentData, forecastData, airQualityData, uvData] = await Promise.all([
      fetchWeatherData(`weather?q=${city}&units=${currentUnit}&appid=${API_KEY}`),
      fetchWeatherData(`forecast?q=${city}&units=${currentUnit}&appid=${API_KEY}`),
      fetchAirQualityData(city),
      fetchUVIndex(city)
    ]);
    
    // Update UI with the fetched data
    updateCurrentWeather(currentData);
    updateForecast(forecastData);
    updateAirQuality(airQualityData);
    updateUVIndex(uvData);
    updateMap(currentData.coord);
    
    // Save to recent searches
    saveSearch(city);
    
    // Show the weather result section
    elements.weatherResult.style.display = 'block';
    
    // Update favorite button state
    updateFavoriteButton(city);
    
  } catch (error) {
    showError(error.message || 'Failed to fetch weather data. Please try again.');
  } finally {
    showLoading(false);
  }
}

// CORS proxy URL - you can use this one or set up your own
const CORS_PROXY = 'https://cors-anywhere.herokuapp.com/';

// Fetch weather data from OpenWeatherMap API with CORS proxy
async function fetchWeatherData(endpoint) {
  try {
    const response = await fetch(`${CORS_PROXY}https://api.openweathermap.org/data/2.5/${endpoint}`, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    
    if (!response.ok) {
      throw new Error('City not found. Please try another location.');
    }
    
    return await response.json();
  } catch (error) {
    console.error('API Error:', error);
    // Try direct connection if proxy fails (might work if CORS is enabled on the server)
    const directResponse = await fetch(`https://api.openweathermap.org/data/2.5/${endpoint}`);
    if (!directResponse.ok) {
      throw new Error('Failed to fetch weather data. Please try again later.');
    }
    return await directResponse.json();
  }
}

// Fetch air quality data
async function fetchAirQualityData(city) {
  try {
    // First, get the coordinates for the city
    const geoResponse = await fetch(`${CORS_PROXY}https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${API_KEY}`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    });
    
    if (!geoResponse.ok) return null;
    
    const geoData = await geoResponse.json();
    if (geoData.length === 0) return null;
    
    const { lat, lon } = geoData[0];
    
    // Then get air quality data
    const aqResponse = await fetch(`${CORS_PROXY}https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    });
    
    if (!aqResponse.ok) return null;
    
    return await aqResponse.json();
  } catch (error) {
    console.error('Error fetching air quality data:', error);
    return null;
  }
}

// Fetch UV index data
async function fetchUVIndex(city) {
  try {
    // First, get the coordinates for the city
    const geoResponse = await fetch(`${CORS_PROXY}https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${API_KEY}`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    });
    
    if (!geoResponse.ok) return null;
    
    const geoData = await geoResponse.json();
    if (geoData.length === 0) return null;
    
    const { lat, lon } = geoData[0];
    
    // Then get UV index data
    const uvResponse = await fetch(`${CORS_PROXY}https://api.openweathermap.org/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${API_KEY}`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    });
    
    if (!uvResponse.ok) return null;
    
    return await uvResponse.json();
  } catch (error) {
    console.error('Error fetching UV index data:', error);
    return null;
  }
}

// Update current weather display
function updateCurrentWeather(data) {
  if (!data) return;
  
  // Update city name and date
  elements.cityName.textContent = `${data.name}, ${data.sys.country}`;
  updateCurrentDate();
  
  // Update weather icon
  const iconCode = data.weather[0].icon;
  elements.weatherIcon.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  elements.weatherIcon.alt = data.weather[0].description;
  
  // Update temperature and description
  elements.temperature.textContent = `${Math.round(data.main.temp)}`;
  elements.description.textContent = data.weather[0].description
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  
  // Update weather details
  elements.feelsLike.textContent = `${Math.round(data.main.feels_like)}°`;
  elements.humidity.textContent = `${data.main.humidity}%`;
  elements.windSpeed.textContent = `${Math.round(data.wind.speed)} ${currentUnit === 'metric' ? 'km/h' : 'mph'}`;
  elements.pressure.textContent = `${data.main.pressure} hPa`;
  
  // Show the weather result section
  elements.weatherResult.style.display = 'block';
  
  // Update favorite button state
  updateFavoriteButton(data.name);
  
  // Show all dashboard sections
  document.querySelectorAll('.dashboard-section').forEach(section => {
    section.style.display = 'block';
  });
  
  // Activate the current weather tab by default
  document.querySelector('.tab-btn[data-tab="current"]').click();
}

// Update forecast display
function updateForecast(data) {
  if (!data || !data.list) return;
  
  const hourlyForecast = data.list.slice(0, 8); // Next 24 hours (3-hour intervals)
  const dailyForecast = [];
  
  // Process daily forecast (one entry per day at 12:00 PM)
  data.list.forEach(item => {
    const date = new Date(item.dt * 1000);
    const hour = date.getHours();
    const dateStr = date.toDateString();
    
    // Only take one forecast per day (around noon)
    if (hour >= 11 && hour <= 14) {
      if (!dailyForecast.some(d => d.date === dateStr)) {
        dailyForecast.push({
          date: dateStr,
          day: date.toLocaleDateString('en-US', { weekday: 'short' }),
          temp: item.main.temp,
          icon: item.weather[0].icon,
          description: item.weather[0].description
        });
      }
    }
  });
  
  // Update hourly forecast
  updateHourlyForecast(hourlyForecast);
  
  // Update daily forecast
  updateDailyForecast(dailyForecast);
}

// Update hourly forecast
function updateHourlyForecast(hourlyData) {
  elements.hourlyContainer.innerHTML = '';
  
  hourlyData.forEach(item => {
    const time = new Date(item.dt * 1000).toLocaleTimeString([], { hour: '2-digit' });
    const temp = Math.round(item.main.temp);
    const icon = item.weather[0].icon;
    
    const hourlyItem = document.createElement('div');
    hourlyItem.className = 'hourly-item';
    hourlyItem.innerHTML = `
      <div class="hourly-time">${time}</div>
      <img src="https://openweathermap.org/img/wn/${icon}.png" alt="${item.weather[0].description}" class="hourly-icon">
      <div class="hourly-temp">${temp}°</div>
    `;
    
    elements.hourlyContainer.appendChild(hourlyItem);
  });
  
  elements.hourlyForecast.style.display = 'block';
}

// Update daily forecast
function updateDailyForecast(dailyData) {
  elements.forecastCards.innerHTML = '';
  
  dailyData.slice(0, 5).forEach(day => {
    const forecastCard = document.createElement('div');
    forecastCard.className = 'forecast-card';
    forecastCard.innerHTML = `
      <div class="forecast-day">${day.day}</div>
      <div class="forecast-weather">
        <img src="https://openweathermap.org/img/wn/${day.icon}.png" alt="${day.description}" class="forecast-icon">
        <div class="forecast-temp">
          <div class="forecast-temp-max">${Math.round(day.temp)}°</div>
          <div class="forecast-temp-min">${Math.round(day.temp - 3)}°</div>
        </div>
      </div>
    `;
    
    elements.forecastCards.appendChild(forecastCard);
  });
  
  elements.dailyForecast.style.display = 'block';
}

// Update air quality display
function updateAirQuality(data) {
  if (!data || !data.list || data.list.length === 0) return;
  
  const aqi = data.list[0].main.aqi;
  const components = data.list[0].components;
  
  // Set AQI value
  document.querySelectorAll('#aqiValue').forEach(el => {
    el.textContent = aqi;
  });
  
  // Set AQI category
  const aqiCategories = {
    1: { text: 'Good', class: 'good' },
    2: { text: 'Fair', class: 'moderate' },
    3: { text: 'Moderate', class: 'sensitive' },
    4: { text: 'Poor', class: 'unhealthy' },
    5: { text: 'Very Poor', class: 'very-unhealthy' }
  };
  
  const category = aqiCategories[aqi] || { text: 'Unknown', class: 'hazardous' };
  
  document.querySelectorAll('#aqiCategory').forEach(el => {
    el.textContent = category.text;
    el.className = 'aqi-category ' + category.class;
  });
  
  // Update pollutant values
  if (components) {
    document.getElementById('pm25').textContent = components.pm2_5 ? `${components.pm2_5.toFixed(1)} µg/m³` : '--';
    document.getElementById('pm10').textContent = components.pm10 ? `${components.pm10.toFixed(1)} µg/m³` : '--';
    document.getElementById('o3').textContent = components.o3 ? `${components.o3.toFixed(1)} µg/m³` : '--';
    document.getElementById('no2').textContent = components.no2 ? `${components.no2.toFixed(1)} µg/m³` : '--';
    document.getElementById('so2').textContent = components.so2 ? `${components.so2.toFixed(1)} µg/m³` : '--';
    document.getElementById('co').textContent = components.co ? `${components.co.toFixed(1)} mg/m³` : '--';
  }
  
  // Highlight active AQI level in the scale
  document.querySelectorAll('.aqi-level').forEach((level, index) => {
    if (index === aqi - 1) {
      level.classList.add('active');
    } else {
      level.classList.remove('active');
    }
  });
}

// Update UV index display
function updateUVIndex(data) {
  if (!data || data.value === undefined) return;
  
  const uvIndex = Math.round(data.value * 10) / 10; // Round to 1 decimal place
  
  // Update all UV index displays
  document.querySelectorAll('#uvIndex').forEach(el => {
    el.textContent = uvIndex;
  });
  
  // Set UV index category
  let uvCategory = '';
  let uvLevel = 0;
  
  if (uvIndex <= 2) {
    uvCategory = 'Low';
    uvLevel = 0;
  } else if (uvIndex <= 5) {
    uvCategory = 'Moderate';
    uvLevel = 1;
  } else if (uvIndex <= 7) {
    uvCategory = 'High';
    uvLevel = 2;
  } else if (uvIndex <= 10) {
    uvCategory = 'Very High';
    uvLevel = 3;
  } else {
    uvCategory = 'Extreme';
    uvLevel = 4;
  }
  
  // Update UV category displays
  document.querySelectorAll('#uvCategory').forEach(el => {
    el.textContent = uvCategory;
    el.className = 'uv-category';
  });
  
  // Highlight active UV level in the scale
  document.querySelectorAll('.uv-level').forEach(level => {
    level.classList.remove('active');
    if (parseInt(level.dataset.level) === uvLevel) {
      level.classList.add('active');
    }
  });
}

// Update UV scale indicator
function updateUVScale(uvIndex) {
  const uvLevels = document.querySelectorAll('.uv-level');
  let activeLevel = 0;
  
  if (uvIndex <= 2) activeLevel = 0;
  else if (uvIndex <= 5) activeLevel = 1;
  else if (uvIndex <= 7) activeLevel = 2;
  else if (uvIndex <= 10) activeLevel = 3;
  else activeLevel = 4;
  
  uvLevels.forEach((level, index) => {
    if (index <= activeLevel) {
      level.classList.add('active');
    } else {
      level.classList.remove('active');
    }
  });
}

// Update map with weather data
function updateMap(coords) {
  if (!coords || !coords.lat || !coords.lon) return;
  
  // Initialize map if it doesn't exist
  if (!map) {
    map = L.map('map').setView([coords.lat, coords.lon], 10);
    
    // Add base tile layer (OpenStreetMap)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);
    
    // Initialize weather layer (will be added in setupMapLayers)
    map.weatherLayer = null;
    
    // Set up map layer controls
    setupMapLayers();
    
    // Set default layer to temperature
    const defaultLayerBtn = document.querySelector('.map-layer-btn[data-layer="temperature"]');
    if (defaultLayerBtn) {
      defaultLayerBtn.click();
    }
  } else {
    map.setView([coords.lat, coords.lon], 10);
  }
  
  // Add marker for current location
  if (map.marker) {
    map.marker.setLatLng([coords.lat, coords.lon]);
  } else {
    map.marker = L.marker([coords.lat, coords.lon]).addTo(map);
  }
  
  // Show the map section
  elements.weatherMapSection.style.display = 'block';
}

// Set up map layers
function setupMapLayers() {
  const layerBtns = document.querySelectorAll('.map-layer-btn');
  
  layerBtns.forEach(btn => {
    // Set up click handler if not already set
    if (!btn._hasLayerHandler) {
      btn.addEventListener('click', function() {
        // Remove active class from all buttons
        layerBtns.forEach(b => b.classList.remove('active'));
        
        // Add active class to clicked button
        this.classList.add('active');
        
        // Get the layer type from data attribute
        const layerType = this.dataset.layer;
        let layerUrl = '';
        
        // Set the appropriate layer URL based on selection
        switch(layerType) {
          case 'temperature':
            layerUrl = `https://tile.openweathermap.org/map/temp_new/{z}/{x}/{y}.png?appid=${API_KEY}`;
            break;
          case 'precipitation':
            layerUrl = `https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${API_KEY}`;
            break;
          case 'clouds':
            layerUrl = `https://tile.openweathermap.org/map/clouds_new/{z}/{x}/{y}.png?appid=${API_KEY}`;
            break;
          case 'wind':
            layerUrl = `https://tile.openweathermap.org/map/wind_new/{z}/{x}/{y}.png?appid=${API_KEY}`;
            break;
          default:
            console.error('Unknown layer type:', layerType);
            return;
        }
        
        // Remove existing weather layer if it exists
        if (map.weatherLayer) {
          map.removeLayer(map.weatherLayer);
        }
        
        try {
          // Add the new layer
          map.weatherLayer = L.tileLayer(layerUrl, {
            attribution: 'Weather data OpenWeatherMap',
            opacity: 0.7,
            maxZoom: 19,
            tileSize: 256,
            zoomOffset: 0
          }).addTo(map);
          
          console.log(`Switched to ${layerType} layer`);
          
          // Update the current layer type
          map.currentLayer = layerType;
          
        } catch (error) {
          console.error('Error loading map layer:', error);
          showError(`Failed to load ${layerType} data. Please try again.`);
        }
      });
      
      // Mark button as having a handler to prevent duplicates
      btn._hasLayerHandler = true;
    }
  });
}

// Toggle between metric and imperial units
function toggleUnits(unit) {
  if (unit === currentUnit) return;
  
  currentUnit = unit;
  
  // Update active button state
  elements.unitBtns.forEach(btn => {
    if (btn.dataset.unit === unit) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  // Save preference
  savePreferences();
  
  // Refresh weather data with new units
  if (elements.cityName.textContent) {
    getWeatherByCity(elements.cityName.textContent.split(',')[0].trim());
  }
}

// Get current location using geolocation API
function getCurrentLocation() {
  showLoading(true);
  
  if ('geolocation' in navigator) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        currentLocation = { lat: latitude, lon: longitude };
        
        // Get city name from coordinates
        fetch(`https://api.openweathermap.org/geo/1.0/reverse?lat=${latitude}&lon=${longitude}&limit=1&appid=${API_KEY}`)
          .then(response => response.json())
          .then(data => {
            if (data && data.length > 0) {
              elements.cityInput.value = data[0].name;
              getWeatherByCity(data[0].name);
            } else {
              throw new Error('Location not found');
            }
          })
          .catch(error => {
            showError('Could not get location name. Please try searching manually.');
            showLoading(false);
          });
      },
      (error) => {
        console.error('Geolocation error:', error);
        showError('Could not access your location. Please enable location services or search manually.');
        showLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  } else {
    showError('Geolocation is not supported by your browser');
    showLoading(false);
  }
}

// Save search to recent searches
function saveSearch(city) {
  let searches = JSON.parse(localStorage.getItem('recentSearches')) || [];
  
  // Remove if already exists
  searches = searches.filter(item => item.toLowerCase() !== city.toLowerCase());
  
  // Add to beginning of array
  searches.unshift(city);
  
  // Keep only last 5 searches
  if (searches.length > 5) {
    searches = searches.slice(0, 5);
  }
  
  // Save to localStorage
  localStorage.setItem('recentSearches', JSON.stringify(searches));
  
  // Update recent searches display
  updateRecentSearches(searches);
}

// Update recent searches display
function updateRecentSearches(searches) {
  const searchList = document.getElementById('searchList');
  searchList.innerHTML = '';
  
  searches.forEach(city => {
    const searchItem = document.createElement('div');
    searchItem.className = 'search-item';
    searchItem.innerHTML = `
      <i class="fas fa-search"></i>
      <span>${city}</span>
    `;
    
    searchItem.addEventListener('click', () => {
      elements.cityInput.value = city;
      getWeatherByCity(city);
    });
    
    searchList.appendChild(searchItem);
  });
}

// Toggle favorite status
function toggleFavorite() {
  const city = elements.cityName.textContent.split(',')[0].trim();
  if (!city) return;
  
  let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
  const index = favorites.indexOf(city);
  
  if (index === -1) {
    // Add to favorites
    favorites.push(city);
    elements.favoriteBtn.innerHTML = '<i class="fas fa-heart"></i>';
    elements.favoriteBtn.classList.add('active');
  } else {
    // Remove from favorites
    favorites.splice(index, 1);
    elements.favoriteBtn.innerHTML = '<i class="far fa-heart"></i>';
    elements.favoriteBtn.classList.remove('active');
  }
  
  // Save to localStorage
  localStorage.setItem('favorites', JSON.stringify(favorites));
}

// Update favorite button state
function updateFavoriteButton(city) {
  const favorites = JSON.parse(localStorage.getItem('favorites')) || [];
  const isFavorite = favorites.includes(city);
  
  if (isFavorite) {
    elements.favoriteBtn.innerHTML = '<i class="fas fa-heart"></i>';
    elements.favoriteBtn.classList.add('active');
  } else {
    elements.favoriteBtn.innerHTML = '<i class="far fa-heart"></i>';
    elements.favoriteBtn.classList.remove('active');
  }
}

// Navigate to different sections
function navigateTo(section) {
  // Hide all sections
  document.querySelectorAll('section').forEach(sec => {
    sec.style.display = 'none';
  });
  
  // Show selected section
  if (section === 'current') {
    elements.weatherResult.style.display = 'block';
  } else if (section === 'hourly') {
    elements.hourlyForecast.style.display = 'block';
  } else if (section === 'daily') {
    elements.dailyForecast.style.display = 'block';
  } else if (section === 'map') {
    elements.weatherMapSection.style.display = 'block';
  } else if (section === 'favorites') {
    showFavorites();
  }
  
  // Update active nav button
  elements.navBtns.forEach(btn => {
    if (btn.dataset.section === section) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// Show favorites
function showFavorites() {
  const favorites = JSON.parse(localStorage.getItem('favorites')) || [];
  
  if (favorites.length === 0) {
    elements.weatherResult.innerHTML = `
      <div class="no-favorites">
        <i class="far fa-star"></i>
        <h3>No favorites yet</h3>
        <p>Add cities to your favorites to see them here</p>
      </div>
    `;
  } else {
    let html = '<div class="favorites-grid">';
    
    favorites.forEach(city => {
      html += `
        <div class="favorite-card" data-city="${city}">
          <h4>${city}</h4>
          <button class="btn-view" data-city="${city}">View Weather</button>
          <button class="btn-remove" data-city="${city}"><i class="fas fa-times"></i></button>
        </div>
      `;
    });
    
    html += '</div>';
    elements.weatherResult.innerHTML = `
      <div class="favorites-container">
        <h2><i class="fas fa-star"></i> Favorite Cities</h2>
        ${html}
      </div>
    `;
    
    // Add event listeners
    document.querySelectorAll('.btn-view').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const city = btn.dataset.city;
        elements.cityInput.value = city;
        getWeatherByCity(city);
        navigateTo('current');
      });
    });
    
    document.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const city = btn.dataset.city;
        removeFavorite(city);
      });
    });
  }
  
  elements.weatherResult.style.display = 'block';
}

// Remove from favorites
function removeFavorite(city) {
  let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
  favorites = favorites.filter(fav => fav !== city);
  localStorage.setItem('favorites', JSON.stringify(favorites));
  
  // Update UI
  showFavorites();
  
  // If the current city is unfavorited, update the favorite button
  if (elements.cityName.textContent.startsWith(city)) {
    updateFavoriteButton(city);
  }
}

// Toggle theme (light/dark mode)
function toggleTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  
  if (isDark) {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('theme', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('theme', 'dark');
  }
  
  // Update toggle switch
  elements.themeToggle.checked = !isDark;
}

// Load user preferences
function loadPreferences() {
  // Load theme preference
  const savedTheme = localStorage.getItem('theme') || 'light';
  if (savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    elements.themeToggle.checked = true;
  }
  
  // Load unit preference
  const savedUnit = localStorage.getItem('unit') || 'metric';
  currentUnit = savedUnit;
  
  // Update unit buttons
  elements.unitBtns.forEach(btn => {
    if (btn.dataset.unit === savedUnit) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  // Load recent searches
  const recentSearches = JSON.parse(localStorage.getItem('recentSearches')) || [];
  updateRecentSearches(recentSearches);
}

// Save user preferences
function savePreferences() {
  localStorage.setItem('unit', currentUnit);
  // Theme is saved in the toggleTheme function
}

// Update current date
function updateCurrentDate() {
  const now = new Date();
  const options = { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  };
  
  elements.currentDate.textContent = now.toLocaleDateString('en-US', options);
}

// Show loading overlay
function showLoading(show) {
  if (show) {
    elements.loadingOverlay.style.display = 'flex';
  } else {
    elements.loadingOverlay.style.display = 'none';
  }
}

// Show error message in modal
function showError(message) {
  elements.errorMessage.textContent = message;
  elements.errorModal.classList.add('show');
}

// Make init function available globally
window.initApp = init;

// Initialize the app when the DOM is fully loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOMContentLoaded has already fired
  init();
}
