/* Photos for live batches: assets/img/live/<name>.webp
   Picked by category, or set art: "fullstack" | "data" | "design" | "mern" | "film" on a batch in SR.trainings.
   Stock photos from Pexels (free for commercial use): list in assets/img/live/CREDITS.txt */
(function () {
  const NAMES = ["fullstack", "data", "design", "mern", "film"], BY_CAT = { Development: "fullstack", Data: "data", Design: "design", Creative: "film" };
  SR.batchPic = (t) => `assets/img/live/${NAMES.includes(t.art) ? t.art : BY_CAT[t.cat] || "fullstack"}.webp`;
})();
