"use strict";

const taycanPrice = document.querySelector("#taycan-price");

async function renderTaycanPrice() {
  const response = await fetch("/misc/taycan-prices.json", {cache: "no-cache"});
  if (!response.ok) return;
  const {used, newBuild} = await response.json();
  const checkedAt = Date.parse(used?.checkedAt);
  const now = Date.now();
  const fresh = Number.isFinite(checkedAt) && checkedAt <= now && now - checkedAt < 36 * 60 * 60 * 1000;
  const validPrice = (offer) => Number.isSafeInteger(offer?.price) && offer.price > 0;
  const validSource = (offer) => {
    if (typeof offer?.source !== "string") return false;
    try {
      const url = new URL(offer.source);
      return url.protocol === "https:" && !url.username && !url.password && url.pathname.length > 1;
    } catch {
      return false;
    }
  };
  const activeUsed = fresh && used.status === "active" && validPrice(used) && validSource(used);
  const offer = activeUsed ? used : newBuild;
  if (!validPrice(offer) || !validSource(offer) ||
      (!activeUsed && offer.source !== "https://porsche-code.com/PVYN7ZA0")) return;
  const price = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD", maximumFractionDigits: 0}).format(offer.price);
  const label = activeUsed ? "Used yellow Taycan asking price" : "New Speedyellow Taycan configured MSRP";
  taycanPrice.textContent = price;
  taycanPrice.href = offer.source;
  taycanPrice.title = label;
  taycanPrice.setAttribute("aria-label", label + ": " + price);
}

if (taycanPrice) renderTaycanPrice().catch(() => { /* Keep the sourced new-build fallback. */ });
