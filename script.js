const params = new URLSearchParams(window.location.search);
const layoutType = params.get('layout') || '3x1'; // Default ke 3x1
let orient = params.get('orient') || 'portrait';

// DOM Elements
const frame = document.getElementById('frame');
const video = document.getElementById('video');
const portraitBtn = document.getElementById('portraitBtn');
const landscapeBtn = document.getElementById('landscapeBtn');
const canvas = document.getElementById('canvas');
const snapBtn = document.getElementById('snap');
const resetBtn = document.getElementById('reset');
const downloadBtn = document.getElementById('downloadBtn');
const timerEl = document.getElementById('timer');
const clearStickersBtn = document.getElementById('clearStickersBtn');

// State Variables
let currentSlot = 0;
let canvasBg = '#ffffff';
let totalSlots = 0;
let isTakingPhoto = false;

// === STICKER STATE ===
let selectedSticker = null;
let placedStickers = []; // Array of { emoji, x, y, size, frameEl }

// Konfigurasi Layout
const layoutConfig = {
    '3x1': { slots: 3, cols: 1 },
    '2x1': { slots: 2, cols: 1 },
    '2x3': { slots: 6, cols: 2 },
};

// Konfigurasi Ukuran — responsif berdasarkan lebar layar
function getSlotSizes() {
    const screenW = window.innerWidth;
    
    if (screenW <= 480) {
        return {
            portrait: { w: Math.min(screenW - 60, 280), h: Math.min(screenW - 60, 280) },
            landscape: { w: Math.min(screenW - 60, 280), h: Math.min((screenW - 60) * 0.75, 210) }
        };
    } else if (screenW <= 768) {
        return {
            portrait: { w: Math.min(screenW - 80, 340), h: Math.min(screenW - 80, 340) },
            landscape: { w: Math.min(screenW - 80, 340), h: Math.min((screenW - 80) * 0.75, 255) }
        };
    } else {
        return {
            portrait: { w: 400, h: 400 },
            landscape: { w: 400, h: 300 }
        };
    }
}

// --- Inisialisasi ---
function init() {
    setupCamera();
    renderUI();
    generateFrame();
    initStickerPicker();
}

// 1. Setup Kamera
function setupCamera() {
    navigator.mediaDevices.getUserMedia({ 
        video: { 
            width: { ideal: 1280 }, 
            height: { ideal: 720 },
            facingMode: "user"
        } 
    })
    .then(stream => video.srcObject = stream)
    .catch(err => alert("Gagal akses kamera: " + err));
}

// 2. Render UI (Tombol & Ukuran Video)
function renderUI() {
    const sizes = getSlotSizes();
    const size = sizes[orient];
    
    // Set ukuran video agar proporsional dengan hasil foto
    video.style.width = `${size.w}px`;
    video.style.height = `${size.h}px`;

    // Update style tombol aktif (vanilla CSS classes)
    portraitBtn.classList.toggle('active', orient === 'portrait');
    landscapeBtn.classList.toggle('active', orient === 'landscape');
}

// 3. Generate Frame Secara Dinamis
function generateFrame() {
    const config = layoutConfig[layoutType] || layoutConfig['3x1'];
    totalSlots = config.slots;
    const sizes = getSlotSizes();
    const size = sizes[orient];

    // Reset isi frame
    frame.innerHTML = '';
    placedStickers = []; // Clear stickers when regenerating frame
    if (clearStickersBtn) clearStickersBtn.classList.add('hidden');
    
    // Set Grid Container
    const gridDiv = document.createElement('div');
    gridDiv.className = 'frame-grid';
    gridDiv.style.display = 'grid';
    gridDiv.style.gap = '12px';
    gridDiv.style.margin = '0 auto';
    gridDiv.style.gridTemplateColumns = `repeat(${config.cols}, 1fr)`;

    // Scale down slots for 2x3 layout
    const scaleFactor = layoutType === '2x3' ? 1.5 : 1;

    // Buat Slot (Looping)
    for (let i = 0; i < totalSlots; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        slot.style.width = `${size.w / scaleFactor}px`;
        slot.style.height = `${size.h / scaleFactor}px`;
        
        // Tambahkan efek flash putih
        const flash = document.createElement('div');
        flash.className = 'flash';
        slot.appendChild(flash);
        
        gridDiv.appendChild(slot);
    }

    frame.appendChild(gridDiv);
    
    // Add click listener on frame for placing stickers
    frame.addEventListener('click', handleFrameClick);
}

// === STICKER SYSTEM ===

function initStickerPicker() {
    const stickerGrid = document.getElementById('stickerGrid');
    if (!stickerGrid) return;

    stickerGrid.querySelectorAll('.sticker-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const emoji = btn.dataset.sticker;
            
            // Toggle selection
            if (selectedSticker === emoji) {
                selectedSticker = null;
                btn.classList.remove('selected');
            } else {
                // Deselect previous
                stickerGrid.querySelectorAll('.sticker-item').forEach(b => b.classList.remove('selected'));
                selectedSticker = emoji;
                btn.classList.add('selected');
            }

            // Toggle cursor on frame
            frame.classList.toggle('sticker-cursor', selectedSticker !== null);
        });
    });
}

function handleFrameClick(e) {
    if (!selectedSticker) return;
    
    // Prevent placing on non-frame areas
    const frameRect = frame.getBoundingClientRect();
    const x = e.clientX - frameRect.left;
    const y = e.clientY - frameRect.top;

    // Make sure click is within frame bounds
    if (x < 0 || y < 0 || x > frameRect.width || y > frameRect.height) return;

    placeSticker(selectedSticker, x, y);
}

function placeSticker(emoji, x, y) {
    const stickerEl = document.createElement('div');
    stickerEl.className = 'placed-sticker';
    stickerEl.textContent = emoji;
    stickerEl.style.left = `${x}px`;
    stickerEl.style.top = `${y}px`;
    stickerEl.style.fontSize = '2rem';

    // Make sticker draggable
    makeDraggable(stickerEl);

    // Add resize handles via pinch/scroll
    stickerEl.addEventListener('wheel', (e) => {
        e.preventDefault();
        const currentSize = parseFloat(stickerEl.style.fontSize);
        const newSize = e.deltaY < 0 
            ? Math.min(currentSize + 0.25, 6) 
            : Math.max(currentSize - 0.25, 0.75);
        stickerEl.style.fontSize = `${newSize}rem`;
    });

    // Double click to remove
    stickerEl.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        stickerEl.remove();
        placedStickers = placedStickers.filter(s => s.el !== stickerEl);
        if (placedStickers.length === 0 && clearStickersBtn) {
            clearStickersBtn.classList.add('hidden');
        }
    });

    frame.appendChild(stickerEl);
    placedStickers.push({ emoji, el: stickerEl });
    
    // Show clear button
    if (clearStickersBtn) clearStickersBtn.classList.remove('hidden');
}

function makeDraggable(el) {
    let isDragging = false;
    let startX, startY, origX, origY;

    const onStart = (e) => {
        isDragging = true;
        const touch = e.touches ? e.touches[0] : e;
        startX = touch.clientX;
        startY = touch.clientY;
        origX = parseInt(el.style.left);
        origY = parseInt(el.style.top);
        el.style.zIndex = 20;
        el.style.cursor = 'grabbing';
        e.preventDefault();
    };

    const onMove = (e) => {
        if (!isDragging) return;
        const touch = e.touches ? e.touches[0] : e;
        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        el.style.left = `${origX + dx}px`;
        el.style.top = `${origY + dy}px`;
        e.preventDefault();
    };

    const onEnd = () => {
        isDragging = false;
        el.style.zIndex = 10;
        el.style.cursor = 'grab';
    };

    // Mouse events
    el.addEventListener('mousedown', onStart);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onEnd);

    // Touch events  
    el.addEventListener('touchstart', onStart, { passive: false });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd);
}

window.clearAllStickers = () => {
    placedStickers.forEach(s => s.el.remove());
    placedStickers = [];
    if (clearStickersBtn) clearStickersBtn.classList.add('hidden');
};

// --- Event Listeners ---

// Ganti Orientasi
portraitBtn.onclick = () => changeOrientation('portrait');
landscapeBtn.onclick = () => changeOrientation('landscape');

function changeOrientation(newOrient) {
    if (currentSlot > 0) {
        if(!confirm("Ganti orientasi akan mereset foto. Lanjutkan?")) return;
        resetPhotos();
    }
    orient = newOrient;
    
    // Update URL tanpa reload
    const newUrl = new URL(window.location);
    newUrl.searchParams.set('orient', newOrient);
    window.history.pushState({}, '', newUrl);

    renderUI();
    generateFrame();
}

// Ganti Background
window.setBg = (color) => {
    canvasBg = color;
    frame.style.backgroundColor = color;
};

// Ambil Foto
snapBtn.addEventListener('click', () => {
    if (isTakingPhoto || currentSlot >= totalSlots) return;
    
    isTakingPhoto = true;
    let count = 3;
    timerEl.textContent = count;
    timerEl.classList.remove('hidden');
    snapBtn.disabled = true;

    const interval = setInterval(() => {
        count--;
        if (count === 0) {
            clearInterval(interval);
            timerEl.classList.add('hidden');
            takePhoto();
            isTakingPhoto = false;
            
            // Cek apakah sudah penuh?
            if (currentSlot < totalSlots) {
                snapBtn.disabled = false; 
            } else {
                finishSession();
            }
        } else {
            timerEl.textContent = count;
        }
    }, 1000);
});

function takePhoto() {
    const slots = document.querySelectorAll('.slot');
    if (currentSlot >= slots.length) return;

    // Efek visual flash
    const flash = slots[currentSlot].querySelector('.flash');
    flash.style.opacity = 1;
    setTimeout(() => flash.style.opacity = 0, 200);

    // Capture High Res dari Video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    
    // Flip horizontal agar sesuai cermin
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    
    ctx.drawImage(video, 0, 0);

    // Buat Image Element
    const img = new Image();
    img.src = canvas.toDataURL('image/jpeg', 0.9);
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    
    slots[currentSlot].appendChild(img);
    currentSlot++;
}

function finishSession() {
    snapBtn.classList.add('hidden');
    resetBtn.classList.remove('hidden');
    downloadBtn.classList.remove('hidden');
}

// Reset
resetBtn.addEventListener('click', resetPhotos);

function resetPhotos() {
    currentSlot = 0;
    const imgs = document.querySelectorAll('.slot img');
    imgs.forEach(img => img.remove());
    
    snapBtn.classList.remove('hidden');
    snapBtn.disabled = false;
    resetBtn.classList.add('hidden');
    downloadBtn.classList.add('hidden');
    
    // Also clear stickers
    clearAllStickers();
}

// --- Logic Download Canvas (with stickers) ---
window.downloadCanvas = () => {
    const SCALE = 2;
    const gap = 16 * SCALE;
    const padding = 36 * SCALE;
    
    const config = layoutConfig[layoutType] || layoutConfig['3x1'];
    const slotsDOM = document.querySelectorAll('.slot');
    
    // Ambil ukuran slot asli dari DOM
    const slotRect = slotsDOM[0].getBoundingClientRect();
    const slotW = slotRect.width * SCALE;
    const slotH = slotRect.height * SCALE;

    const cols = config.cols;
    const rows = Math.ceil(config.slots / cols);

    // Hitung ukuran canvas final
    canvas.width = (slotW * cols) + (gap * (cols - 1)) + (padding * 2);
    canvas.height = (slotH * rows) + (gap * (rows - 1)) + (padding * 2) + (80 * SCALE);

    const ctx = canvas.getContext('2d');

    // 1. Gambar Background
    ctx.fillStyle = canvasBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Gambar Foto-foto
    slotsDOM.forEach((slot, i) => {
        const img = slot.querySelector('img');
        if (!img) return;

        const col = i % cols;
        const row = Math.floor(i / cols);

        const x = padding + (col * (slotW + gap));
        const y = padding + (row * (slotH + gap));

        drawCover(ctx, img, x, y, slotW, slotH);
    });

    // 3. Gambar Stiker ke Canvas
    const frameRect = frame.getBoundingClientRect();
    placedStickers.forEach(sticker => {
        const el = sticker.el;
        const stickerRect = el.getBoundingClientRect();
        
        // Convert position relative to frame → canvas coords
        const relX = (stickerRect.left - frameRect.left + stickerRect.width / 2) / frameRect.width;
        const relY = (stickerRect.top - frameRect.top + stickerRect.height / 2) / frameRect.height;
        
        const canvasX = relX * canvas.width;
        const canvasY = relY * canvas.height;
        
        // Scale emoji size
        const fontSize = parseFloat(el.style.fontSize) * 16 * SCALE;
        ctx.font = `${fontSize}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sticker.emoji, canvasX, canvasY);
    });
    
    // 4. Tambah Watermark
    const textColor = canvasBg === '#ffffff' ? '#3f3f3f' : (canvasBg === '#000000' ? '#cccccc' : '#ffffff');
    ctx.fillStyle = textColor;
    ctx.font = `bold ${24 * SCALE}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText("MY PHOTOBOOTH", canvas.width / 2, canvas.height - (30 * SCALE));
    ctx.font = `${14 * SCALE}px Inter, sans-serif`;
    ctx.fillText(new Date().toLocaleDateString(), canvas.width / 2, canvas.height - (10 * SCALE));

    // 5. Download
    const link = document.createElement('a');
    link.download = `photobooth-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
};

// Fungsi Helper untuk Crop Gambar (Object-Fit: Cover logic)
function drawCover(ctx, img, x, y, w, h) {
    const targetRatio = w / h;
    const sourceRatio = img.naturalWidth / img.naturalHeight;

    let sx, sy, sw, sh;

    if (sourceRatio > targetRatio) {
        sh = img.naturalHeight;
        sw = sh * targetRatio;
        sx = (img.naturalWidth - sw) / 2;
        sy = 0;
    } else {
        sw = img.naturalWidth;
        sh = sw / targetRatio;
        sx = 0;
        sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Responsive: Re-render on resize (debounced)
let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        if (currentSlot === 0) {
            renderUI();
            generateFrame();
        }
    }, 300);
});

// Jalankan
init();