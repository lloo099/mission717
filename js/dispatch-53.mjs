// The capacity model only counts packed parameters. It does not model a particular GPU.
export function weightGB(parametersB, bits) {
  return parametersB * bits / 8;
}

export function mountDiagrams(root) {
  if (!root || root.querySelector(".weight-lab")) return;
  const table = Array.from(root.querySelectorAll("table")).find(t => t.rows[0]?.cells[0]?.textContent.trim() === "每个参数");
  const block = table?.closest(".tbl, .prose-tablewrap");
  if (!block) return;
  const sheet = new URL("../css/dispatch-53.css",import.meta.url).href;
  if (!Array.from(document.styleSheets).some(s => s.href === sheet)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = sheet;
    document.head.append(link);
  }
  const models = [["Hy4.1 flash",220],["Ling-3.3-flash",560]];
  const lab = document.createElement("section");
  lab.className = "weight-lab";
  lab.setAttribute("aria-label","模型权重存储估算");
  lab.innerHTML = `<fieldset><legend>每个参数占几位？</legend>
    <div>${[4,8,16].map(n => `<label><input type="radio" name="weight-bits" value="${n}" ${n===4?"checked":""}><span>${n} 位</span></label>`).join("")}</div></fieldset>
    <div class="weight-stats" aria-live="polite" aria-atomic="true">
      ${models.map(([name,n])=>`<div class="weight-row"><span>${name} <small>${n}B</small></span><strong></strong><div aria-hidden="true"><i></i></div></div>`).join("")}
      <div class="weight-note"></div>
    </div>
    <details><summary>展开全部位宽的估算表</summary></details>`;
  const render = () => {
    const bits = Number(lab.querySelector(":checked").value);
    lab.querySelectorAll(".weight-row").forEach((row,i) => {
      const size = weightGB(models[i][1],bits);
      row.querySelector("strong").textContent = size.toLocaleString("en-US") + " GB";
      row.querySelector("i").style.width = (100 * size / weightGB(560,16)) + "%";
    });
    lab.querySelector(".weight-note").textContent =
      `${bits} 位下，两套完整权重相差 ${weightGB(560-220,bits)} GB。图中满格为 1,120 GB，仅计算权重。`;
  };
  lab.addEventListener("change",render);
  render();
  block.before(lab);
  lab.querySelector("details").append(block);
}

if (typeof document !== "undefined" && document.body?.dataset.page === "reader") {
  mountDiagrams(document.querySelector(".reading-page main"));
}
