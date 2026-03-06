// Newby Buick GMC — Inventory Scraper v4 (no Promise)
(function () {
  "use strict";

  console.log("[GMC] v4 scraper loaded:", location.pathname);

  if (location.pathname.includes("search") || location.pathname.match(/\/(new|used)-/)) {
    injectScrapeButton();
  }

  chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
    if (msg.action === "getPageContext") {
      sendResponse({ url: location.href, isListPage: location.pathname.includes("search") });
    }
    return true;
  });

  function injectScrapeButton() {
    var btn = document.createElement("div");
    btn.id = "gmc-scrape-fab";
    btn.innerHTML = '<div class="gmc-fab"><span class="gmc-fab__icon">N</span><span class="gmc-fab__label">Scrape for FB</span></div>';
    document.body.appendChild(btn);

    btn.addEventListener("click", function(e) {
      e.preventDefault();
      e.stopPropagation();
      console.log("[GMC] v4 Scrape clicked");

      var fab = btn.querySelector(".gmc-fab");
      fab.classList.add("gmc-fab--loading");

      try {
        var isDetail = !!location.pathname.match(/\/(new|used)-/);
        console.log("[GMC] isDetail:", isDetail);

        if (isDetail) {
          var result = doScrapeDetail();
          console.log("[GMC] Detail result:", result.year, result.make, result.model, result.photos.length, "photos");
          fab.classList.remove("gmc-fab--loading");
          if (result.year) {
            chrome.runtime.sendMessage({ action: "addScrapedVehicle", data: result }, function(resp) {
              console.log("[GMC] bg response:", JSON.stringify(resp));
            });
            showOverlay("Scraped: " + result.year + " " + result.make + " " + result.model + " (" + result.photos.length + " photos)");
          } else {
            showOverlay("Could not parse vehicle from this page.", "warning");
          }
        } else {
          var data = doScrapeList();
          console.log("[GMC] List result:", data.length, "vehicles");
          fab.classList.remove("gmc-fab--loading");
          if (data.length > 0) {
            chrome.runtime.sendMessage({ action: "addScrapedVehicles", data: data }, function(resp) {
              console.log("[GMC] bg response:", JSON.stringify(resp));
            });
            showOverlay("Found " + data.length + " vehicles!");
          } else {
            showOverlay("No vehicles found. Scroll down to load more.", "warning");
          }
        }
      } catch(err) {
        console.error("[GMC] ERROR:", err.message, err.stack);
        fab.classList.remove("gmc-fab--loading");
        showOverlay("Error: " + err.message, "error");
      }
    });
  }

  function doScrapeList() {
    var vehicles = [];
    var seenVins = {};
    var links = document.querySelectorAll('a[href*="/new-St"], a[href*="/used-St"]');
    console.log("[GMC] Found", links.length, "vehicle links");

    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var href = link.getAttribute("href");
      var parsed = parseUrl(href);
      if (!parsed || seenVins[parsed.vin]) continue;
      seenVins[parsed.vin] = true;

      var container = link.closest("div") || link.parentElement;
      var img = container ? container.querySelector("img") : null;
      var photoUrl = imgSrc(img);
      var txt = container ? container.textContent : "";
      var pm = txt.match(/\$[\d,]+/);

      vehicles.push({
        condition: parsed.condition, year: parsed.year, make: parsed.make,
        model: parsed.model, trim: parsed.trim, vin: parsed.vin,
        photoUrl: photoUrl, price: pm ? pm[0] : "",
        listingUrl: href.startsWith("http") ? href : location.origin + href,
        photos: photoUrl ? [photoUrl] : [],
        scrapedAt: new Date().toISOString()
      });
    }
    return vehicles;
  }

  function doScrapeDetail() {
    var parsed = parseUrl(location.pathname) || {};
    var photos = [];
    var seen = {};
    var imgs = document.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) {
      var src = imgSrc(imgs[i]);
      if (src && isVehicleImg(src) && !seen[src]) {
        seen[src] = true;
        photos.push(src);
      }
    }
    var body = document.body.innerText;
    var price = "";
    var pm = body.match(/(?:Price After All Offers|Newby Price|MSRP)[:\s]*\$([\d,]+)/i);
    if (pm) price = "$" + pm[1];

    return {
      year: parsed.year || "", make: parsed.make || "GMC", model: parsed.model || "",
      trim: parsed.trim || "", vin: parsed.vin || "", price: price,
      photos: photos, photoUrl: photos[0] || "", listingUrl: location.href,
      scrapedAt: new Date().toISOString()
    };
  }

  function parseUrl(href) {
    if (!href) return null;
    var m = href.match(/\/(new|used)-[\w+%]+-(\d{4})-([\w]+)-([\w+%]+?)(?:-([\w+%]+?))?-([A-HJ-NPR-Z0-9]{17})/i);
    if (!m) return null;
    function d(s) { return decodeURIComponent((s || "").replace(/\+/g, " ")); }
    return { condition: m[1], year: m[2], make: d(m[3]), model: d(m[4]), trim: d(m[5] || ""), vin: m[6] };
  }

  function imgSrc(img) {
    if (!img) return "";
    var s = img.getAttribute("data-src") || img.getAttribute("data-lazy") || img.currentSrc || img.src || "";
    return s ? s.split("?")[0] : "";
  }

  function isVehicleImg(src) {
    var s = src.toLowerCase();
    var bad = ["logo","icon","badge","sprite","placeholder","skeleton","transparent","spacer","pixel","tracking","facebook","twitter","staff","avatar","dealeron","favicon","btn","arrow","chevron","nav","menu","1x1","assets/logos"];
    for (var i = 0; i < bad.length; i++) if (s.indexOf(bad[i]) >= 0) return false;
    var good = ["vehicle","inventory","photo","image","vhr","chromadata","evox","dealer","stock","media",".jpg",".jpeg",".png",".webp"];
    for (var j = 0; j < good.length; j++) if (s.indexOf(good[j]) >= 0) return true;
    return false;
  }

  function showOverlay(text, type) {
    type = type || "success";
    console.log("[GMC] Notify:", type, text);
    var old = document.getElementById("gmc-autopilot-notification");
    if (old) old.remove();
    var el = document.createElement("div");
    el.id = "gmc-autopilot-notification";
    el.className = "gmc-notification gmc-notification--" + type;
    el.textContent = text;
    document.body.appendChild(el);
    requestAnimationFrame(function() { el.classList.add("gmc-notification--visible"); });
    setTimeout(function() { el.classList.remove("gmc-notification--visible"); setTimeout(function() { el.remove(); }, 400); }, 5000);
  }
})();
