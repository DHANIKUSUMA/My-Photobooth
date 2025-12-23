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

// State Variables
let currentSlot = 0;
let canvasBg = '#ffffff';
let totalSlots = 0;
let isTakingPhoto = false;

// Konfigurasi Layout (PENTING: Menggantikan IF yang panjang)
const layoutConfig = {
    '3x1': { slots: 3, cols: 1 },
    '2x1': { slots: 2, cols: 1 },
    '2x3': { slots: 6, cols: 2 },
};

// Konfigurasi Ukuran (Agar mudah diubah)
const sizes = {
    portrait: { w: 400, h: 400 }, // Rasio 3:4
    landscape: { w: 400, h: 300 } // Rasio 4:3
};

// --- Inisialisasi ---
function init() {
    setupCamera();
    renderUI();
    generateFrame();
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
    const size = sizes[orient];
    
    // Set ukuran video agar proporsional dengan hasil foto
    // Kita gunakan style inline agar akurat pixel-nya untuk preview
    video.style.width = `${size.w}px`;
    video.style.height = `${size.h}px`;

    // Update style tombol aktif
    const activeClass = "bg-black text-white ring-2 ring-offset-2 ring-black";
    const inactiveClass = "bg-gray-200 text-gray-700 hover:bg-gray-300";

    portraitBtn.className = `px-4 py-2 rounded-full font-medium transition ${orient === 'portrait' ? activeClass : inactiveClass}`;
    landscapeBtn.className = `px-4 py-2 rounded-full font-medium transition ${orient === 'landscape' ? activeClass : inactiveClass}`;
}

// 3. Generate Frame Secara Dinamis
function generateFrame() {
    const config = layoutConfig[layoutType] || layoutConfig['3x1'];
    totalSlots = config.slots;
    const size = sizes[orient];

    // Reset isi frame
    frame.innerHTML = '';
    
    // Set Grid Container
    const gridDiv = document.createElement('div');
    gridDiv.className = `grid gap-4 mx-auto`;
    gridDiv.style.gridTemplateColumns = `repeat(${config.cols}, 1fr)`;

    // Buat Slot (Looping)
    for (let i = 0; i < totalSlots; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot bg-gray-200 overflow-hidden relative shadow-inner';
        slot.style.width = `${size.w / (layoutType === '2x3' ? 1.5 : 1)}px`; // Perkecil sedikit jika grid 2x3 agar muat di layar
        slot.style.height = `${size.h / (layoutType === '2x3' ? 1.5 : 1)}px`;
        
        // Tambahkan efek flash putih
        const flash = document.createElement('div');
        flash.className = 'flash absolute inset-0 bg-white opacity-0 pointer-events-none transition-opacity duration-200';
        slot.appendChild(flash);
        
        gridDiv.appendChild(slot);
    }

    frame.appendChild(gridDiv);
    
    // Styling Frame Container (Rounded Corner)
    frame.style.borderRadius = '1rem'; 
}

// --- Event Listeners ---

// Ganti Orientasi (Tanpa Reload Halaman agar smooth)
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
    
    // Flip horizontal agar sesuai cermin (opsional, sesuaikan kebutuhan)
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    
    ctx.drawImage(video, 0, 0);

    // Buat Image Element
    const img = new Image();
    img.src = canvas.toDataURL('image/jpeg', 0.9);
    img.className = 'w-full h-full object-cover'; // CSS handles display aspect ratio
    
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
}

// --- Logic Download Canvas (Diperbaiki) ---
window.downloadCanvas = () => {
    const SCALE = 2; // Resolusi output (2x lipat dari tampilan)
    const gap = 20 * SCALE;
    const padding = 40 * SCALE;
    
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
    canvas.height = (slotH * rows) + (gap * (rows - 1)) + (padding * 2) + 100; // +100 untuk watermark bawah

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

        // PENTING: Gunakan fungsi drawCover yang pintar
        drawCover(ctx, img, x, y, slotW, slotH);
    });
    
    // 3. Tambah Text/Watermark (Opsional)
    ctx.fillStyle = canvasBg === '#ffffffff' ? '#3f3f3fff' : '#000000ff';
    ctx.font = `bold ${24 * SCALE}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText("PHOTOBOOTH INSPIRATION", canvas.width / 2, canvas.height - (30 * SCALE));
    ctx.font = `${14 * SCALE}px sans-serif`;
    ctx.fillText(new Date().toLocaleDateString(), canvas.width / 2, canvas.height - (10 * SCALE));

    // 4. Download
    const link = document.createElement('a');
    link.download = `photobooth-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
};

// Fungsi Helper untuk Crop Gambar (Object-Fit: Cover logic)
function drawCover(ctx, img, x, y, w, h) {
    // Rasio aspek target (slot)
    const targetRatio = w / h;
    // Rasio aspek sumber (gambar asli dari kamera)
    const sourceRatio = img.naturalWidth / img.naturalHeight;

    let sx, sy, sw, sh;

    if (sourceRatio > targetRatio) {
        // Gambar lebih lebar dari slot -> Crop kiri-kanan
        sh = img.naturalHeight;
        sw = sh * targetRatio;
        sx = (img.naturalWidth - sw) / 2;
        sy = 0;
    } else {
        // Gambar lebih tinggi dari slot -> Crop atas-bawah
        sw = img.naturalWidth;
        sh = sw / targetRatio;
        sx = 0;
        sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Jalankan
init();