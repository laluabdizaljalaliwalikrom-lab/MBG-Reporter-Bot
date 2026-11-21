try {
  var t = localStorage.getItem("mbg_theme");
  if (t === "light") {
    document.documentElement.classList.add("light");
    document.documentElement.classList.remove("dark");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", "#f8fafc");
  } else {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
  }
} catch (e) {}
