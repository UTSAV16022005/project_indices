try {
  document.documentElement.dataset.palette = localStorage.getItem("wmg.accessible") === "true" ? "accessible" : "standard";
  document.documentElement.dataset.theme =
    localStorage.getItem("wmg.light") === "true" ? "light" : "dark";
} catch {
  document.documentElement.dataset.theme = "dark";
}
document
  .querySelector("meta[name=theme-color]")
  ?.setAttribute(
    "content",
    getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
  );
