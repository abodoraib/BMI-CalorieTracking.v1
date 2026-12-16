/**
 * barcode-scanner.js
 *
 * Modular barcode scanner using the html5-qrcode library.
 * Handles live camera stream capture and file-upload fallback.
 */
(function () {
  "use strict";

  /* ─── Configuration ─── */
  const CONFIG = {
    readerId: "reader",
    btnStart: "btn-start",
    btnStop: "btn-stop",
    fileInput: "file-input",
    statusBadge: "scanner-status",
    onBarcodeSuccess: null, // override externally or pass via init()
    fps: 15,
    formatsToScan: [
      Html5QrcodeSupportedFormats.QR_CODE,
      Html5QrcodeSupportedFormats.EAN_13,
      Html5QrcodeSupportedFormats.EAN_8,
      Html5QrcodeSupportedFormats.CODE_128,
      Html5QrcodeSupportedFormats.CODE_39,
      Html5QrcodeSupportedFormats.UPC_A,
      Html5QrcodeSupportedFormats.UPC_E,
      Html5QrcodeSupportedFormats.DATA_MATRIX,
      Html5QrcodeSupportedFormats.AZTEC,
    ],
  };

  /* ─── DOM refs (lazy) ─── */
  let readerEl = null;
  let html5QrCode = null;
  let isScanning = false;

  /* ─── Helpers ─── */

  function setStatus(text, type) {
    var badge = document.getElementById(CONFIG.statusBadge);
    if (!badge) return;
    badge.textContent = text;
    badge.className = "status-badge " + type;
  }

  function showResult(elId, text) {
    var el = document.getElementById(elId);
    if (!el) return;
    el.textContent = text;
  }

  /* ─── Core Scanner Class ─── */
  var BarcodeScanner = {
    /**
     * Initialise and return a new Html5Qrcode instance.
     */
    create: function () {
      if (html5QrCode) return html5QrCode;
      readerEl = document.getElementById(CONFIG.readerId);
      html5QrCode = new Html5Qrcode(CONFIG.readerId);
      return html5QrCode;
    },

    /**
     * Attempt rear-camera scan.
     *
     * @param {Function} [onSuccess]  – override for the scan callback
     */
    start: function (onSuccess) {
      if (isScanning) return;

      var qrcode = this.create();
      var success = onSuccess || CONFIG.onBarcodeSuccess;

      var successCallback = function (decodedText) {
        // Fire the user callback then stop to avoid duplicate reads
        isScanning = false;
        qrcode.stop().then(function () {
          setStatus("Barcode captured", "success");
          updateButtons(false);
        }).catch(function (err) {
          console.warn("Stop error:", err);
        });

        if (typeof success === "function") {
          success(decodedText);
        }
      };

      var failureCallback = function (err) {
        console.warn("Scan decode error:", err);
      };

      var config = {
        fps: CONFIG.fps,
        qrbox: { width: 280, height: 280 },
        aspectRatio: 1 / 1,
        formatsToScan: CONFIG.formatsToScan,
      };

      setStatus("Requesting camera…", "pending");

      qrcode.start(
        { facingMode: "environment" }, // rear camera preference
        config,
        successCallback,
        failureCallback
      )
        .then(function () {
          isScanning = true;
          setStatus("Scanning", "active");
          updateButtons(true);
        })
        .catch(function (err) {
          setStatus("Camera denied", "error");
          updateButtons(false);
          console.error("Camera start failed:", err);
        });
    },

    /**
     * Stop the active camera stream.
     */
    stop: function () {
      var qrcode = this.create();
      if (!isScanning) return;

      qrcode
        .stop()
        .then(function () {
          isScanning = false;
          setStatus("Scanner stopped", "idle");
          updateButtons(false);
        })
        .catch(function (err) {
          console.error("Stop failed:", err);
        });
    },

    /**
     * Scan a single image from a File / Blob / ImageData.
     *
     * @param {File|Blob|ImageData} source
     * @param {Function}            [onSuccess]
     */
    scanFile: function (source, onSuccess) {
      var qrcode = this.create();
      var success = onSuccess || CONFIG.onBarcodeSuccess;

      qrcode
        .scanFileV2(source, false)
        .then(function (result) {
          var text = result && result.length ? result[0].text : null;
          if (!text) {
            showResult("file-result", "No barcode found in the image.");
            return;
          }
          showResult("file-result", "Scanned: " + text);
          if (typeof success === "function") success(text);
        })
        .catch(function (err) {
          showResult("file-result", null);
          console.error("File scan failed:", err);
        });
    },
  };

  /* ─── Button state toggles ─── */

  function updateButtons(scanActive) {
    var start = document.getElementById(CONFIG.btnStart);
    var stop = document.getElementById(CONFIG.btnStop);
    if (start) start.disabled = scanActive;
    if (stop) stop.disabled = !scanActive;
  }

  /* ─── Wiring ─── */

  function wireEvents() {
    var startBtn = document.getElementById(CONFIG.btnStart);
    var stopBtn = document.getElementById(CONFIG.btnStop);
    var fileInput = document.getElementById(CONFIG.fileInput);

    if (startBtn) {
      startBtn.addEventListener("click", function () {
        BarcodeScanner.start();
      });
    }

    if (stopBtn) {
      stopBtn.addEventListener("click", function () {
        BarcodeScanner.stop();
      });
    }

    if (fileInput) {
      fileInput.addEventListener("change", function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        BarcodeScanner.scanFile(file);
      });
    }
  }

  /* ─── Bootstrap ─── */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireEvents);
  } else {
    wireEvents();
  }

  /* ─── Public API ─── */
  BarcodeScanner.CONFIG = CONFIG;
  window.BarcodeScanner = BarcodeScanner;

  /* ─── Example: register global success handler ─── */
  CONFIG.onBarcodeSuccess = function (decodedText) {
    showResult("result", "Scanned: " + decodedText);
  };
})();
