// Background service worker for tracking screen time
let currentDomain = null;
let startTime = Date.now();
let lastSaveTime = Date.now();
const SAVE_INTERVAL = 5000; // Save every 5 seconds

// Get today's date key for storage
function getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// Format time in seconds
function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

// Get current active tab
async function getCurrentTab() {
    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        return tabs[0];
    } catch (error) {
        return null;
    }
}

// Extract domain from URL
function getDomain(url) {
    if (!url) return null;
    try {
        const urlObj = new URL(url);
        // Skip chrome:// and extension pages
        if (urlObj.protocol === 'chrome:' || urlObj.protocol === 'chrome-extension:') {
            return null;
        }
        return urlObj.hostname.replace('www.', '');
    } catch {
        return null;
    }
}

// Save time data to storage
async function saveTimeData(domain, timeSpent) {
    const todayKey = getTodayKey();
    
    try {
        const result = await chrome.storage.local.get([todayKey]);
        const data = result[todayKey] || { totalTime: 0, sites: {} };
        
        // Update domain time
        data.sites[domain] = (data.sites[domain] || 0) + timeSpent;
        data.totalTime += timeSpent;
        
        await chrome.storage.local.set({ [todayKey]: data });
    } catch (error) {
        console.error('Error saving time data:', error);
    }
}

// Track time for current domain
async function trackTime() {
    const now = Date.now();
    const tab = await getCurrentTab();
    const domain = tab ? getDomain(tab.url) : null;
    
    // If domain changed, save previous domain time
    if (currentDomain && currentDomain !== domain) {
        const timeSpent = Math.floor((now - startTime) / 1000);
        if (timeSpent > 0) {
            await saveTimeData(currentDomain, timeSpent);
        }
        startTime = now;
    }
    
    // Update current domain
    if (domain && domain !== currentDomain) {
        currentDomain = domain;
        startTime = now;
    }
    
    // Periodic save for current domain
    if (currentDomain && (now - lastSaveTime) >= SAVE_INTERVAL) {
        const timeSpent = Math.floor((now - lastSaveTime) / 1000);
        if (timeSpent > 0) {
            await saveTimeData(currentDomain, timeSpent);
        }
        lastSaveTime = now;
    }
}

// Listen for tab changes
chrome.tabs.onActivated.addListener(async () => {
    await trackTime();
});

// Listen for URL changes in active tab
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.url && tab.active) {
        await trackTime();
    }
});

// Listen for window focus changes
chrome.windows.onFocusChanged.addListener(async (windowId) => {
    if (windowId === chrome.windows.WINDOW_ID_NONE) {
        // Window lost focus, save current time
        if (currentDomain) {
            const timeSpent = Math.floor((Date.now() - startTime) / 1000);
            if (timeSpent > 0) {
                await saveTimeData(currentDomain, timeSpent);
            }
            currentDomain = null;
        }
    } else {
        // Window gained focus, start tracking
        await trackTime();
    }
});

// Track time every second
setInterval(trackTime, 1000);

// Clean up old data (keep last 30 days)
async function cleanupOldData() {
    try {
        const allData = await chrome.storage.local.get(null);
        const today = new Date();
        const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        
        for (const key in allData) {
            if (key.match(/^\d{4}-\d{2}-\d{2}$/)) {
                const date = new Date(key);
                if (date < thirtyDaysAgo) {
                    await chrome.storage.local.remove(key);
                }
            }
        }
    } catch (error) {
        console.error('Error cleaning up old data:', error);
    }
}

// Clean up once a day
setInterval(cleanupOldData, 24 * 60 * 60 * 1000);

console.log('Screen time tracker initialized');
