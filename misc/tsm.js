(() => {
  "use strict";

  const value = document.querySelector("#tsm-return");
  const date = document.querySelector("#tsm-date");
  const status = document.querySelector("#tsm-status");
  const source = document.querySelector("#tsm-source");
  if (!value || !date || !status || !source) return;

  const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
  const percent = new Intl.NumberFormat("en-US", {
    style: "percent", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  let checkedAt = 0;

  async function update() {
    if (document.hidden || Date.now() - checkedAt < 30 * 60_000) return;
    checkedAt = Date.now();
    try {
      const response = await fetch("/api/misc/tsm", { signal: AbortSignal.timeout(7000) });
      if (!response.ok) return;
      const { asOf, priceReturn, saved } = await response.json();
      if (!Number.isFinite(priceReturn) || priceReturn <= -1 ||
          typeof saved !== "boolean" || !/^\d{4}-\d{2}-\d{2}$/.test(asOf) ||
          asOf < date.dateTime) return;
      const readableDate = day.format(new Date(asOf));
      const formatted = percent.format(priceReturn);
      if (value.textContent !== formatted) value.textContent = formatted;
      date.dateTime = asOf;
      date.textContent = readableDate;
      status.textContent = saved ? "Saved closing price" : "Closing price · Updated after each trading day";
      source.href = "https://ninequantai.com/en/api";
      source.textContent = "NineQuantAI";
    } catch (_) {
      // Keep the last dated value visible during an outage.
    }
  }

  document.addEventListener("visibilitychange", update);
  update();
})();
