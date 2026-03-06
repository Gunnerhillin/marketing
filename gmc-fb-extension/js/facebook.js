// Facebook Content Script
(function () {
  chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
    if (msg.action === "pastePost") {
      var composer = document.querySelector('[role="textbox"][contenteditable="true"]');
      if (composer) {
        composer.focus();
        document.execCommand("insertText", false, msg.data.body);
        notify("Post pasted! Review and publish.");
      } else {
        notify("Click Create post first, then try again.", "warning");
      }
      sendResponse({ success: true });
    }
    if (msg.action === "getPageInfo") sendResponse({ url: location.href, isFacebook: true });
    return true;
  });
  function notify(text, type) {
    type = type || "success";
    var old = document.getElementById("gmc-autopilot-notification");
    if (old) old.remove();
    var el = document.createElement("div");
    el.id = "gmc-autopilot-notification";
    el.className = "gmc-notification gmc-notification--" + type;
    el.textContent = text;
    document.body.appendChild(el);
    requestAnimationFrame(function() { el.classList.add("gmc-notification--visible"); });
    setTimeout(function() { el.classList.remove("gmc-notification--visible"); setTimeout(function() { el.remove(); }, 300); }, 4000);
  }
})();
