console.log('Script starting...');

function calculateYearProgress() {
    const now = new Date();
    const year = now.getFullYear();
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year + 1, 0, 1);
    const totalDays = Math.floor((endOfYear - startOfYear) / (1000 * 60 * 60 * 24));
    const dayOfYear = Math.floor((now - startOfYear) / (1000 * 60 * 60 * 24)) + 1;
    const daysLeft = totalDays - dayOfYear;
    const percentComplete = Math.round((dayOfYear / totalDays) * 100);

    console.log('Progress calculated:', { year, dayOfYear, daysLeft, percentComplete, totalDays });

    return {
        year,
        dayOfYear,
        daysLeft,
        percentComplete,
        totalDays
    };
}

function renderDots(progress) {
    const dotsGrid = document.getElementById('dotsGrid');
    if (!dotsGrid) {
        console.error('dotsGrid element not found!');
        return;
    }
    
    console.log('Rendering dots:', progress.totalDays, 'total,', progress.dayOfYear, 'filled');
    dotsGrid.innerHTML = '';
    
    for (let i = 0; i < progress.totalDays; i++) {
        const dot = document.createElement('div');
        dot.className = i < progress.dayOfYear ? 'dot filled' : 'dot';
        dotsGrid.appendChild(dot);
    }
    
    console.log('Dots rendered:', dotsGrid.children.length);
}

function updateWidget() {
    console.log('Updating widget...');
    const progress = calculateYearProgress();
    
    document.getElementById('year').textContent = progress.year;
    document.getElementById('day').textContent = `Day ${progress.dayOfYear}`;
    document.getElementById('daysLeft').textContent = `${progress.daysLeft} left`;
    document.getElementById('percentage').textContent = `${progress.percentComplete}%`;
    
    renderDots(progress);
    console.log('Widget updated successfully');
}

// Update widget on load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateWidget);
} else {
    updateWidget();
}

// Update at midnight every day
function scheduleNextUpdate() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const msUntilMidnight = tomorrow - now;
    
    setTimeout(() => {
        updateWidget();
        scheduleNextUpdate();
    }, msUntilMidnight);
}

scheduleNextUpdate();

// Screen time tracking functions
function getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatTimeDisplay(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;
    return '0m';
}

async function updateScreenTime() {
    try {
        const todayKey = getTodayKey();
        const result = await chrome.storage.local.get([todayKey]);
        const data = result[todayKey];
        
        const totalTimeEl = document.getElementById('totalTime');
        const sitesListEl = document.getElementById('sitesList');
        
        if (!data || !data.sites || Object.keys(data.sites).length === 0) {
            totalTimeEl.textContent = '0h 0m';
            sitesListEl.innerHTML = '<div class="site-item"><span class="site-domain" style="opacity: 0.5;">No activity yet</span></div>';
            return;
        }
        
        // Update total time
        totalTimeEl.textContent = formatTimeDisplay(data.totalTime);
        
        // Sort sites by time and get top 5
        const sortedSites = Object.entries(data.sites)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
        
        // Render sites list
        sitesListEl.innerHTML = sortedSites.map(([domain, time]) => `
            <div class="site-item">
                <span class="site-domain" title="${domain}">${domain}</span>
                <span class="site-time">${formatTimeDisplay(time)}</span>
            </div>
        `).join('');
        
        console.log('Screen time updated:', data);
    } catch (error) {
        console.error('Error updating screen time:', error);
    }
}

// Update screen time on load and every 10 seconds
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateScreenTime);
} else {
    updateScreenTime();
}

setInterval(updateScreenTime, 10000);

// LeetCode tracker functions
function getLeetCodeKey() {
    const now = new Date();
    return `leetcode-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatTimestamp() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

async function updateLeetCodeDisplay() {
    try {
        const key = getLeetCodeKey();
        const result = await chrome.storage.local.get([key]);
        const data = result[key] || { count: 0, timestamps: [] };
        
        const countEl = document.getElementById('leetcodeCount');
        const logEl = document.getElementById('leetcodeLog');
        
        countEl.textContent = data.count;
        
        // Display timestamps in reverse order (newest first)
        if (data.timestamps && data.timestamps.length > 0) {
            logEl.innerHTML = data.timestamps
                .slice()
                .reverse()
                .map(ts => `<div class="log-entry">${ts}</div>`)
                .join('');
        } else {
            logEl.innerHTML = '';
        }
    } catch (error) {
        console.error('Error updating LeetCode display:', error);
    }
}

async function incrementLeetCode() {
    try {
        const key = getLeetCodeKey();
        const result = await chrome.storage.local.get([key]);
        const data = result[key] || { count: 0, timestamps: [] };
        
        data.count += 1;
        data.timestamps.push(formatTimestamp());
        
        await chrome.storage.local.set({ [key]: data });
        await updateLeetCodeDisplay();
    } catch (error) {
        console.error('Error incrementing LeetCode:', error);
    }
}

async function decrementLeetCode() {
    try {
        const key = getLeetCodeKey();
        const result = await chrome.storage.local.get([key]);
        const data = result[key] || { count: 0, timestamps: [] };
        
        if (data.count > 0) {
            data.count -= 1;
            // Remove last timestamp
            if (data.timestamps.length > 0) {
                data.timestamps.pop();
            }
        }
        
        await chrome.storage.local.set({ [key]: data });
        await updateLeetCodeDisplay();
    } catch (error) {
        console.error('Error decrementing LeetCode:', error);
    }
}

// Initialize LeetCode tracker - click the count to increment
document.getElementById('leetcodeCount').addEventListener('click', incrementLeetCode);

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateLeetCodeDisplay);
} else {
    updateLeetCodeDisplay();
}
