const btn = document.getElementById("btnScan");
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const resultado = document.getElementById("resultado");
const botonesDenom = document.querySelectorAll(".btn-denom");
const cameraWrapper = document.querySelector(".camera-wrapper");

let stream;
let denominacionSeleccionada = null;
let scanning = false;
let intervaloScan;
let procesando = false;

// sonidos simples
const beepOk = new Audio("https://actions.google.com/sounds/v1/cartoon/pop.ogg");
const beepError = new Audio("https://actions.google.com/sounds/v1/alarms/beep_short.ogg");

// -------------------------
// Selección de denominación
// -------------------------
botonesDenom.forEach(boton => {
    boton.addEventListener("click", () => {
        botonesDenom.forEach(b => b.classList.remove("activo"));
        boton.classList.add("activo");
        denominacionSeleccionada = boton.dataset.valor;
        btn.disabled = false;
    });
});

// -------------------------
// Botón Escanear
// -------------------------
btn.addEventListener("click", async () => {
    if (!denominacionSeleccionada) return;

    resultado.innerHTML = "";
    resultado.className = "";

    await iniciarCamara();
});

// -------------------------
// Iniciar cámara y escaneo continuo
// -------------------------
async function iniciarCamara() {

    cameraWrapper.style.display = "block";

    stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } }
    });

    video.srcObject = stream;

    scanning = true;

    intervaloScan = setInterval(() => {
        if (video.readyState === 4) {
            capturarYProcesar();
        }
    }, 700); // analiza cada 700ms
}

// -------------------------
// Capturar y procesar
// -------------------------
function capturarYProcesar() {

    if (!scanning) return;

    const context = canvas.getContext("2d");

    const vw = video.videoWidth;
    const vh = video.videoHeight;

    const cropWidth = vw * 0.7;
    const cropHeight = 90 * (vh / video.clientHeight);

    const cropX = (vw - cropWidth) / 2;
    const cropY = (vh - cropHeight) / 2;

    canvas.width = cropWidth;
    canvas.height = cropHeight;

    context.drawImage(
        video,
        cropX,
        cropY,
        cropWidth,
        cropHeight,
        0,
        0,
        cropWidth,
        cropHeight
    );

    mejorarImagen();
}

// -------------------------
// Mejorar imagen
// -------------------------
function mejorarImagen() {

    const ctx = canvas.getContext("2d");
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {

        let gris = (data[i] + data[i+1] + data[i+2]) / 3;
        gris = (gris - 128) * 2 + 128;
        gris = gris > 150 ? 255 : 0;

        data[i] = data[i+1] = data[i+2] = gris;
    }

    ctx.putImageData(imageData, 0, 0);

    procesarOCR();
}

// -------------------------
// OCR
// -------------------------
function procesarOCR() {

    // 🔒 Si ya hay un OCR corriendo, no iniciar otro
    if (procesando) return;

    procesando = true;

    Tesseract.recognize(
        canvas,
        'eng',
        { tessedit_char_whitelist: '0123456789' }
    )
    .then(({ data: { text } }) => {

        let limpio = text.replace(/\D/g, "");
        let match = limpio.match(/\d{9}/);

        if (match) {
            detenerEscaneo();
            validarBillete(match[0], denominacionSeleccionada);
        }

    })
    .catch(error => {
        console.error("Error OCR:", error);
    })
    .finally(() => {
        // 🔓 Liberamos el candado
        procesando = false;
    });
}

// -------------------------
// Detener cámara
// -------------------------
function detenerEscaneo() {

    scanning = false;
    clearInterval(intervaloScan);

    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    cameraWrapper.style.display = "none";
}
// -----------------------------------
// VALIDACIÓN POR DENOMINACIÓN
// -----------------------------------
function validarBillete(serie, denominacion) {

    const numero = parseInt(serie, 10);
    let rangosNoValidos = [];

    if (denominacion === "10") {
        rangosNoValidos = [
            [77100001, 77550000],
            [78000001, 78450000],
            [78900001, 96350000],
            [96350001, 96800000],
            [96800001, 97250000],
            [98150001, 98600000],
            [104900001, 105350000],
            [105350001, 105800000],
            [106700001, 107150000],
            [107600001, 108050000],
            [108050001, 108500000],
            [109400001, 109850000]
        ];
    }

    if (denominacion === "20") {
        rangosNoValidos = [
            [87280145, 91646549],
            [96650001, 97100000],
            [99800001, 100250000],
            [100250001, 100700000],
            [109250001, 109700000],
            [110600001, 111050000],
            [111050001, 111500000],
            [111950001, 112400000],
            [112400001, 112850000],
            [112850001, 113300000],
            [114200001, 114650000],
            [114650001, 115100000],
            [115100001, 115550000],
            [118700001, 119150000],
            [119150001, 119600000],
            [120500001, 120950000]
        ];
    }

    if (denominacion === "50") {
        rangosNoValidos = [
            [67250001, 67700000],
            [69050001, 69500000],
            [69500001, 69950000],
            [69950001, 70400000],
            [70400001, 70850000],
            [70850001, 71300000],
            [76310012, 85139995],
            [86400001, 86850000],
            [90900001, 91350000],
            [91800001, 92250000]
        ];
    }

let esNoValido = rangosNoValidos.some(rango =>
        numero >= rango[0] && numero <= rango[1]
    );

    if (esNoValido) {
        resultado.innerHTML = `${serie} ✖ Billete de ${denominacion} Bs NO válido`;
        resultado.className = "no-valido";
        beepError.play();
        if (navigator.vibrate) navigator.vibrate([100, 100, 100]);
    } else {
        resultado.innerHTML = `${serie} ✔ Billete de ${denominacion} Bs válido`;
        resultado.className = "valido";
        beepOk.play();
        if (navigator.vibrate) navigator.vibrate(200);
    }
}