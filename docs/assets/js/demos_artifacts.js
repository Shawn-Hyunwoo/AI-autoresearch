/* Verified artifact preview renderers for docs/demos.html (Track C theorem & Track D Figure 1 reproduction).
   All numbers are grounded in published AI-autoresearch-demos artifacts:
   - Track C: 04_main/C_round_02/proof.md & 06_report.md (replicated (1,2,3,4), n=8..64)
   - Track D: 04_main/D_iter_02/seed_{0,1,2}/result/C4/result.json (200 trials, d=5000)
              & 01_claims_selected.json (Meyer et al. 2021 Figure 1 approximate readings) */

(function () {
  let showTrackDIqr = false;

  const TRACK_C_DATA = {
    proofUrl: "https://github.com/Shawn-Hyunwoo/AI-autoresearch-demos/blob/autoresearch/track-c-theorem/track-c-theorem/research_runs/2026-12-01_logdet_gap_bound/04_main/C_round_02/proof.md",
    bv: 0.142308,
    bvRatio: 1.1686,
    actualG: 0.121777,
    rows: [
      { n: 8, bn: 0.137791, blow: 0.094778, ratio: 1.1315 },
      { n: 16, bn: 0.138767, blow: 0.094589, ratio: 1.1395 },
      { n: 32, bn: 0.140377, blow: 0.094123, ratio: 1.1527 },
      { n: 64, bn: 0.141749, blow: 0.093038, ratio: 1.1640 }
    ]
  };

  const TRACK_D_DATA = {
    paperUrl: "https://arxiv.org/abs/2010.09649",
    m: [12, 24, 48, 96, 192, 384, 768, 1008],
    panels: [
      {
        id: "a",
        c: "2.0",
        claim: "C2",
        warn: false,
        title: { en: "(a) c = 2.0, fast decay", ko: "(a) c = 2.0, 빠른 감쇠" },
        yMin: 1e-6,
        yMax: 1e0,
        yTicks: [1e0, 1e-2, 1e-4, 1e-6],
        hutchinson: {
          med: [0.17141944, 0.12210467, 0.08964576, 0.06268569, 0.04438274, 0.03123772, 0.02013883, 0.01808619],
          q25: [0.08374656, 0.05862249, 0.04701617, 0.02901008, 0.0219738, 0.01853537, 0.00879181, 0.00815316],
          q75: [0.28799153, 0.20775001, 0.14733224, 0.10633971, 0.07196004, 0.05241211, 0.03599133, 0.03163766]
        },
        nahutchpp: {
          med: [0.06738296, 0.01932468, 0.00506112, 0.00145669, 0.0003368, 8.854e-5, 2.207e-5, 1.335e-5],
          q25: [0.03546539, 0.00927472, 0.0024329, 0.00073018, 0.000159, 4.273e-5, 1.036e-5, 7.07e-6],
          q75: [0.11242462, 0.03671215, 0.00941939, 0.00251626, 0.00057139, 0.00015235, 3.662e-5, 2.169e-5]
        },
        hutchpp: {
          med: [0.02543393, 0.00704938, 0.00186556, 0.00048339, 0.00011407, 3.071e-5, 7.86e-6, 4.32e-6],
          q25: [0.01366096, 0.00300003, 0.00089237, 0.00022288, 5.673e-5, 1.545e-5, 4.13e-6, 2.17e-6],
          q75: [0.04433848, 0.01160544, 0.00322131, 0.00080855, 0.00020415, 5.006e-5, 1.34e-5, 7.08e-6]
        },
        paperEnd: [
          { method: "hutchinson", val: 2.0e-2, shortTxt: "~2e-2", fullTxt: "2e-2" },
          { method: "nahutchpp", val: 1.35e-5, shortTxt: "~1.4e-5", fullTxt: "1.2e-5 to 1.5e-5" },
          { method: "hutchpp", val: 4.0e-6, shortTxt: "~4e-6", fullTxt: "4e-6" }
        ],
        summary: {
          en: "m=1008 Hutch++ 4.32e-6 vs paper ~4e-6; ordering holds across all m.",
          ko: "m=1008 기준 Hutch++ 4.32e-6 (논문 약 4e-6), 전 구간 순위 일치."
        }
      },
      {
        id: "b",
        c: "1.5",
        claim: "C3",
        warn: false,
        title: { en: "(b) c = 1.5, medium decay", ko: "(b) c = 1.5, 중간 감쇠" },
        yMin: 1e-5,
        yMax: 1e0,
        yTicks: [1e0, 1e-1, 1e-2, 1e-3, 1e-4, 1e-5],
        hutchinson: {
          med: [0.11298511, 0.08132061, 0.0609506, 0.04052695, 0.02943501, 0.02105632, 0.01344617, 0.01226396],
          q25: [0.05606742, 0.03863731, 0.03000163, 0.01849456, 0.01483638, 0.01193287, 0.00600484, 0.00627687],
          q75: [0.19511462, 0.13843658, 0.09622184, 0.06942437, 0.04808146, 0.03456609, 0.02358407, 0.02141633]
        },
        nahutchpp: {
          med: [0.0938875, 0.03465344, 0.01306115, 0.00511522, 0.00166782, 0.00059997, 0.00021023, 0.00013875],
          q25: [0.04779304, 0.01546358, 0.006127, 0.00245833, 0.00078922, 0.00029142, 9.966e-5, 6.518e-5],
          q75: [0.14740339, 0.06174027, 0.02225962, 0.00831666, 0.00281797, 0.00101332, 0.00034197, 0.00022709]
        },
        hutchpp: {
          med: [0.04279963, 0.01472908, 0.00551187, 0.00184884, 0.0007002, 0.00025783, 9.413e-5, 5.565e-5],
          q25: [0.02317119, 0.00777945, 0.00261588, 0.00090679, 0.00030596, 0.00011612, 4.154e-5, 2.736e-5],
          q75: [0.07333229, 0.0263087, 0.00958244, 0.00333048, 0.00118779, 0.00041231, 0.00014943, 9.066e-5]
        },
        paperEnd: [
          { method: "hutchinson", val: 1.2e-2, shortTxt: "~1.2e-2", fullTxt: "1.2e-2" },
          { method: "nahutchpp", val: 1.2e-4, shortTxt: "~1.2e-4", fullTxt: "1.2e-4" },
          { method: "hutchpp", val: 4.5e-5, shortTxt: "~4.5e-5", fullTxt: "4e-5 to 5e-5" }
        ],
        summary: {
          en: "m=1008 Hutch++ 5.56e-5 vs paper ~4.5e-5 (>2 orders below Hutchinson).",
          ko: "m=1008 기준 Hutch++ 5.56e-5 (논문 약 4.5e-5), 2자릿수 이상 격차 재현."
        }
      },
      {
        id: "c",
        c: "1.0",
        claim: "C4",
        warn: false,
        noteWarn: true,
        title: { en: "(c) c = 1.0, slow decay", ko: "(c) c = 1.0, 느린 감쇠" },
        yMin: 1e-4,
        yMax: 2e-1,
        yTicks: [1e-1, 1e-2, 1e-3, 1e-4],
        hutchinson: {
          med: [0.03766227, 0.02821767, 0.01927931, 0.01279365, 0.00945557, 0.00656695, 0.00437626, 0.0039628],
          q25: [0.01867646, 0.01285403, 0.00920046, 0.00608505, 0.00442803, 0.00356087, 0.00207906, 0.00203752],
          q75: [0.06484502, 0.04561244, 0.03225653, 0.02241996, 0.0156537, 0.01159686, 0.00748897, 0.00693328]
        },
        nahutchpp: {
          med: [0.05751275, 0.03111828, 0.0158304, 0.00758638, 0.00397799, 0.00190064, 0.00082163, 0.00064243],
          q25: [0.02760633, 0.01394392, 0.00799898, 0.00405316, 0.00192684, 0.00090073, 0.00041013, 0.00029597],
          q75: [0.10087884, 0.05436144, 0.02572206, 0.0133038, 0.00641314, 0.00304019, 0.00142518, 0.00112759]
        },
        hutchpp: {
          med: [0.03411616, 0.01650521, 0.00836783, 0.00372402, 0.00201005, 0.00095171, 0.00043479, 0.00029241],
          q25: [0.01621866, 0.00752863, 0.00348762, 0.00179175, 0.00096383, 0.00043318, 0.00020034, 0.00014369],
          q75: [0.05711853, 0.02721333, 0.01414553, 0.00705766, 0.00331067, 0.00163403, 0.00074824, 0.00051435]
        },
        paperEnd: [
          { method: "hutchinson", val: 4.0e-3, shortTxt: "~4e-3", fullTxt: "4e-3" },
          { method: "nahutchpp", val: 7.0e-4, shortTxt: "~7e-4", fullTxt: "7e-4" },
          { method: "hutchpp", val: 3.0e-4, shortTxt: "~3e-4", fullTxt: "3e-4" }
        ],
        summary: {
          en: "Audit catch: NA-Hutch++ stays above Hutchinson at m=24, shifting crossover to m=24-48.",
          ko: "감사 적발: m=24까지 NA-Hutch++가 Hutchinson보다 높아 교차점이 m=24~48로 밀림."
        }
      },
      {
        id: "d",
        c: "0.5",
        claim: "C5",
        warn: true,
        noteWarn: true,
        title: { en: "(d) c = 0.5, very slow decay", ko: "(d) c = 0.5, 매우 느린 감쇠" },
        yMin: 1e-4,
        yMax: 3e-2,
        yTicks: [1e-2, 1e-3, 1e-4],
        hutchinson: {
          med: [0.00443138, 0.00302174, 0.00232295, 0.00155716, 0.00120359, 0.00074318, 0.00056522, 0.00049165],
          q25: [0.00220184, 0.00133247, 0.00113631, 0.00076933, 0.00053693, 0.00039581, 0.00025698, 0.00025994],
          q75: [0.00764852, 0.00525697, 0.00370409, 0.00262208, 0.00196146, 0.00138549, 0.00097571, 0.00086631]
        },
        nahutchpp: {
          med: [0.01251969, 0.00922148, 0.00566789, 0.00355994, 0.00257689, 0.001401, 0.00096061, 0.000854],
          q25: [0.00627397, 0.00397942, 0.00283445, 0.00158478, 0.00121468, 0.00065084, 0.00045126, 0.00040421],
          q75: [0.01991985, 0.01499976, 0.00934272, 0.00627945, 0.00435426, 0.00248105, 0.0016484, 0.00136341]
        },
        hutchpp: {
          med: [0.00751849, 0.00457799, 0.00314543, 0.00200261, 0.00127134, 0.00077003, 0.00050057, 0.00037605],
          q25: [0.00344023, 0.00226627, 0.00135229, 0.00089312, 0.00055303, 0.00035883, 0.00022211, 0.0001897],
          q75: [0.01230938, 0.00777748, 0.00524007, 0.0033095, 0.00210973, 0.00130979, 0.00079429, 0.00062855]
        },
        paperEnd: [
          { method: "nahutchpp", val: 7.75e-4, shortTxt: "~7.8e-4", fullTxt: "7.5e-4 to 8e-4" },
          { method: "hutchinson", val: 4.75e-4, shortTxt: "~4.8e-4", fullTxt: "4.5e-4 to 5e-4" },
          { method: "hutchpp", val: 3.75e-4, shortTxt: "~3.8e-4", fullTxt: "3.5e-4 to 4e-4" }
        ],
        summary: {
          en: "C5 not repro: m=1008 ratio matches (0.767 vs ~0.79), but seed 1 NA/H reaches 3.44x at m=24.",
          ko: "C5 미재현: m=1008 비율은 유사(0.767 vs ~0.79)하나 시드 1 m=24에서 NA/H 3.44배 초과."
        }
      }
    ]
  };

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function tex(expr, displayMode, fallbackHtml) {
    if (typeof window !== "undefined" && window.katex && window.katex.renderToString) {
      try {
        return window.katex.renderToString(expr, {
          displayMode: !!displayMode,
          throwOnError: false,
          strict: "ignore"
        });
      } catch (e) {}
    }
    return fallbackHtml || esc(expr);
  }

  function fmtSci(v) {
    if (v >= 0.01) return v.toFixed(4);
    return v.toExponential(2);
  }

  function powLabel(val) {
    const exp = Math.round(Math.log10(val));
    const supMap = { "-": "\u207B", "0": "\u2070", "1": "\u00B9", "2": "\u00B2", "3": "\u00B3", "4": "\u2074", "5": "\u2075", "6": "\u2076" };
    const sup = String(exp).split("").map(function (ch) { return supMap[ch] || ch; }).join("");
    return "10" + sup;
  }

  function resolveLabelY(items, minY, maxY, minGap) {
    const sorted = items.slice().sort(function (a, b) { return a.trueY - b.trueY; });
    sorted.forEach(function (it) { it.labelY = Math.max(minY, Math.min(maxY, it.trueY)); });
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].labelY - sorted[i - 1].labelY < minGap) {
          const mid = (sorted[i].labelY + sorted[i - 1].labelY) / 2;
          sorted[i - 1].labelY = mid - minGap / 2;
          sorted[i].labelY = mid + minGap / 2;
        }
      }
      if (sorted[0].labelY < minY) {
        const shift = minY - sorted[0].labelY;
        sorted.forEach(function (it) { it.labelY += shift; });
      }
      const last = sorted[sorted.length - 1];
      if (last.labelY > maxY) {
        const shift = last.labelY - maxY;
        sorted.forEach(function (it) { it.labelY -= shift; });
      }
    }
    return sorted;
  }

  function buildTrackCSvg(lang) {
    const W = 460;
    const H = 268;
    const padL = 52;
    const padR = 16;
    const padT = 22;
    const padB = 48;
    const pw = W - padL - padR;
    const ph = H - padT - padB;
    const yMin = 0.085;
    const yMax = 0.148;

    function xAt(idx) {
      return padL + ((idx + 0.30) / 3.60) * pw;
    }
    function yAt(v) {
      return padT + ((yMax - v) / (yMax - yMin)) * ph;
    }

    const rows = TRACK_C_DATA.rows;
    const yTicks = [0.09, 0.10, 0.11, 0.12, 0.13, 0.14];
    let svg = '<svg class="art-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      esc(lang === "ko" ? "유한 차원 상계 B_n, 하계 B_n_low, 실제값 G, 연속 상계 B_v 비교 그래프" : "Finite-n upper bound B_n, lower bound B_n_low, actual G, and continuous bound B_v") + '">';

    // Grid & Y ticks
    yTicks.forEach(function (tv) {
      const y = yAt(tv);
      svg += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + y.toFixed(1) + '" text-anchor="end" dominant-baseline="central" font-size="11" fill="var(--ink-muted)">' + tv.toFixed(2) + "</text>";
    });

    // Axes
    svg += '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="var(--chart-axis)" stroke-width="1.2"/>';
    svg += '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="var(--chart-axis)" stroke-width="1.2"/>';

    // Feasible envelope between B_n and B_n_low
    const upperPts = rows.map(function (r, i) { return xAt(i).toFixed(1) + "," + yAt(r.bn).toFixed(1); });
    const lowerPtsRev = rows.slice().reverse().map(function (r, revI) {
      const i = rows.length - 1 - revI;
      return xAt(i).toFixed(1) + "," + yAt(r.blow).toFixed(1);
    });
    svg += '<polygon points="' + upperPts.concat(lowerPtsRev).join(" ") + '" fill="var(--chart-env-fill)"/>';

    // Continuous asymptote B_v (clean label strictly above line at top right)
    const yBv = yAt(TRACK_C_DATA.bv);
    svg += '<line x1="' + padL + '" y1="' + yBv.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yBv.toFixed(1) + '" stroke="var(--ink-muted)" stroke-width="1.4" stroke-dasharray="5 4"/>';
    svg += '<text x="' + (W - padR) + '" y="' + (yBv - 9).toFixed(1) + '" text-anchor="end" font-size="11" font-weight="600" fill="var(--ink-muted)">Bv = 0.1423</text>';

    // Actual G horizontal line (clean label strictly above line at right, far from curves)
    const yG = yAt(TRACK_C_DATA.actualG);
    svg += '<line x1="' + padL + '" y1="' + yG.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + yG.toFixed(1) + '" stroke="var(--ink-secondary)" stroke-width="1.4" stroke-dasharray="2 3"/>';
    svg += '<text x="' + (W - padR) + '" y="' + (yG - 8).toFixed(1) + '" text-anchor="end" font-size="11" font-weight="600" fill="var(--ink-secondary)">G = 0.1218</text>';

    // B_n polyline & point values cleanly below dots
    svg += '<polyline fill="none" stroke="var(--chart-hpp)" stroke-width="2.4" points="' + upperPts.join(" ") + '"/>';
    rows.forEach(function (r, i) {
      const cx = xAt(i);
      const cy = yAt(r.bn);
      svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.6" fill="var(--chart-hpp)"><title>n=' + r.n + ": Bn = " + r.bn.toFixed(6) + " (Bn/G = " + r.ratio.toFixed(4) + ")</title></circle>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (cy + 16).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--chart-hpp)">' + r.bn.toFixed(4) + "</text>";
    });

    // B_n_low polyline & point values cleanly above dots
    const lowerPts = rows.map(function (r, i) { return xAt(i).toFixed(1) + "," + yAt(r.blow).toFixed(1); });
    svg += '<polyline fill="none" stroke="var(--chart-na)" stroke-width="2.2" points="' + lowerPts.join(" ") + '"/>';
    rows.forEach(function (r, i) {
      const cx = xAt(i);
      const cy = yAt(r.blow);
      svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.4" fill="var(--chart-na)"><title>n=' + r.n + ": Bn_low = " + r.blow.toFixed(6) + "</title></circle>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (cy - 10).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--chart-na)">' + r.blow.toFixed(4) + "</text>";
    });

    // X ticks & B_n/G ratio sub-row
    svg += '<text x="' + (padL - 8) + '" y="' + (H - padB + 34) + '" text-anchor="end" font-size="11" fill="var(--ink-muted)">Bn/G</text>';
    rows.forEach(function (r, i) {
      const cx = xAt(i);
      svg += '<line x1="' + cx.toFixed(1) + '" y1="' + (H - padB) + '" x2="' + cx.toFixed(1) + '" y2="' + (H - padB + 4) + '" stroke="var(--chart-axis)" stroke-width="1"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - padB + 18) + '" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">n=' + r.n + "</text>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - padB + 34) + '" text-anchor="middle" font-size="11" fill="var(--ink-muted)">' + r.ratio.toFixed(4) + "x</text>";
    });

    svg += "</svg>";
    return svg;
  }

  function renderTrackC(lang) {
    const ko = lang === "ko";
    const tNxN = tex("n \\times n", false, "n &times; n");
    const tInt = tex("[m, M]", false, "[m, M]");
    const tMu = tex("\\mu", false, "&mu;");
    const tV = tex("v > 0", false, "v &gt; 0");
    const tGap = tex("G(A) = \\log \\mu - \\frac{1}{n}\\sum_{i=1}^{n}\\log \\lambda_i", false, "G(A) = log &mu; - (1/n)&Sigma; log &lambda;<sub>i</sub>");
    const tMainEq = tex("G(A) \\le B_n = \\log \\mu - \\frac{k \\log m + \\log a + j \\log b}{n}", true, "G(A) &le; B<sub>n</sub> = log &mu; - (k log m + log a + j log b) / n");
    const tSubEq = tex("j = \\left\\lfloor \\frac{n(\\mu - m)^2}{(\\mu - m)^2 + v} \\right\\rfloor, \\qquad k = n - 1 - j", true, "j = &lfloor; n(&mu; - m)&sup2; / ((&mu; - m)&sup2; + v) &rfloor;, k = n - 1 - j");
    const tSpec = tex("\\{m^{(k)},\\, a,\\, b^{(j)}\\}", false, "{m<sup>(k)</sup>, a, b<sup>(j)</sup>}");
    const tM = tex("M", false, "M");
    const tBlow = tex("B_n^{\\mathrm{low}}", false, "B<sub>n</sub><sup>low</sup>");
    const tBn = tex("B_n", false, "B<sub>n</sub>");
    const tBv = tex("B_v", false, "B<sub>v</sub>");
    const tG = tex("G", false, "G");
    const tP4A = tex("B_{2n} \\ge B_n", false, "B<sub>2n</sub> &ge; B<sub>n</sub>");
    const tP4B = tex("O(1/n)", false, "O(1/n)");
    const tP5A = tex("m \\to 0", false, "m &rarr; 0");
    const tP5B = tex("\\mu^2 > (n - 1)v", false, "&mu;&sup2; &gt; (n - 1)v");
    const tRatio = tex("B_n / G", false, "B<sub>n</sub> / G");
    const tBvRatio = tex("B_v / G = 1.1686", false, "B<sub>v</sub> / G = 1.1686");

    return '<div class="rp-artifact">' +
      '<div class="art-head">' +
        "<div>" +
          '<h4 class="art-title">' + esc(ko ? "증명된 정리와 유한 차원 상계 수렴" : "Proved theorem and finite-n bound convergence") + "</h4>" +
        "</div>" +
        '<a class="art-ext-link" href="' + esc(TRACK_C_DATA.proofUrl) + '" target="_blank" rel="noopener noreferrer">' +
          esc(ko ? "증명 원문 (proof.md)" : "Full proof (proof.md)") +
        "</a>" +
      "</div>" +

      '<div class="art-c-grid">' +
        '<div class="thm-card">' +
          '<div class="thm-card-head">' +
            '<span class="thm-label">' + esc(ko ? "정리 1: 유한 n 정확 양측 경계" : "Theorem 1: Exact finite-n bounds") + "</span>" +
            '<span class="audit-verdict av-clean">' + (ko ? "증명 통과" : "Proof accepted") + "</span>" +
          "</div>" +
          '<p class="thm-setup">' +
            (ko
              ? tNxN + " 대칭 양정치(SPD) 행렬의 고윳값이 " + tInt + "에 속하고 평균 " + tMu + ", 분산 " + tV + "일 때, 로그행렬식 젠센 간극 " + tGap + "의 정확한 최댓값과 최솟값은 닫힌 공식으로 주어집니다."
              : "For an " + tNxN + " SPD matrix with eigenvalues in " + tInt + ", mean " + tMu + ", and variance " + tV + ", the log-det Jensen gap " + tGap + " attains exact closed-form bounds:") +
          "</p>" +
          '<div class="thm-formula-box">' +
            '<div class="thm-eq-main">' + tMainEq + "</div>" +
            '<div class="thm-eq-sub">' + tSubEq + "</div>" +
          "</div>" +
          '<ul class="thm-notes">' +
            "<li><strong>" + esc(ko ? "극값 스펙트럼:" : "Extremal spectrum:") + "</strong> " +
              (ko
                ? "최댓값은 다중집합 " + tSpec + "에서 유일하게 달성되며 " + tM + "에 무관합니다. 상단 끝점 " + tM + "의 거울상으로 정확 하계 " + tBlow + "도 얻습니다."
                : "Uniquely attained at " + tSpec + ", independent of " + tM + ". Mirroring at " + tM + " yields the exact lower bound " + tBlow + ".") +
            "</li>" +
            "<li><strong>" + esc(ko ? "증명 핵심:" : "Proof core:") + "</strong> " +
              (ko
                ? "세 고윳값을 3차 다항식의 근으로 보고 상수항만 올리면 합과 제곱합(평균, 분산)은 보존되면서 곱만 엄격히 줄어들어 극값이 아닌 배치를 모두 배제합니다."
                : "Viewing three eigenvalues as roots of a cubic and shifting only the constant term preserves mean and variance while strictly lowering their product, ruling out all non-extremal patterns.") +
            "</li>" +
          "</ul>" +
          '<div class="thm-props">' +
            '<div class="thm-prop-item">' +
              '<span class="thm-prop-tag">' + esc(ko ? "명제 4 (2차 보강)" : "Prop. 4 (round 2)") + "</span><br>" +
              (ko
                ? "차원 배증 시 " + tP4A + "이며 연속 상계 " + tBv + "에 " + tP4B + " 오차로 수렴합니다."
                : "Doubling dimension yields " + tP4A + ", converging to " + tBv + " within " + tP4B + ".") +
            "</div>" +
            '<div class="thm-prop-item">' +
              '<span class="thm-prop-tag">' + esc(ko ? "명제 5 (2차 보강)" : "Prop. 5 (round 2)") + "</span><br>" +
              (ko
                ? tP5A + " 극한에서 " + tBn + "이 유계일 필요충분조건은 " + tP5B + "입니다."
                : "As " + tP5A + ", " + tBn + " stays bounded if and only if " + tP5B + ".") +
            "</div>" +
          "</div>" +
        "</div>" +

        '<div class="art-chart-card">' +
          '<div class="art-chart-head">' +
            '<h5 class="art-chart-title">' + esc(ko ? "복제 스펙트럼 (1, 2, 3, 4) 상계 수렴" : "Replicated (1, 2, 3, 4) bound convergence") + "</h5>" +
            '<span class="art-chart-sub mono">06_report.md (n = 8..64)</span>' +
          "</div>" +
          '<div class="art-c-legend">' +
            '<span class="leg-item"><span class="leg-line is-dashed" aria-hidden="true"></span><span>' + (ko ? "연속 상계 " + tBv : "Continuous " + tBv) + "</span></span>" +
            '<span class="leg-item"><span class="leg-line is-bn" aria-hidden="true"></span><span>' + (ko ? "유한 상계 " + tBn : "Upper " + tBn) + "</span></span>" +
            '<span class="leg-item"><span class="leg-line is-dotted" aria-hidden="true"></span><span>' + (ko ? "실제 간극 " + tG : "Actual " + tG) + "</span></span>" +
            '<span class="leg-item"><span class="leg-line is-blow" aria-hidden="true"></span><span>' + (ko ? "유한 하계 " + tBlow : "Lower " + tBlow) + "</span></span>" +
          "</div>" +
          buildTrackCSvg(lang) +
          '<p class="art-chart-caption">' +
            (ko
              ? "비율 " + tRatio + "는 1.1315(n=8)에서 1.1640(n=64)로 수렴하며 항상 연속 한계 " + tBvRatio + " 아래에 머뭅니다."
              : "The ratio " + tRatio + " approaches " + tBvRatio + " from strictly below (1.1315 at n=8 to 1.1640 at n=64).") +
          "</p>" +
        "</div>" +
      "</div>" +
    "</div>";
  }

  function buildTrackDPanelSvg(panel, lang) {
    const W = 460;
    const H = 228;
    const padL = 48;
    const splitX = 354;
    const rightEnd = 456;
    const padT = 24;
    const padB = 34;
    const leftW = splitX - padL;
    const ph = H - padT - padB;

    const xMinL = Math.log10(9);
    const xMaxL = Math.log10(1180);
    const yMinL = Math.log10(panel.yMin);
    const yMaxL = Math.log10(panel.yMax);

    function xOf(m) {
      return padL + ((Math.log10(m) - xMinL) / (xMaxL - xMinL)) * leftW;
    }
    function yOf(v) {
      const clamped = Math.max(panel.yMin, Math.min(panel.yMax, v));
      return padT + ((yMaxL - Math.log10(clamped)) / (yMaxL - yMinL)) * ph;
    }

    const methods = [
      { key: "hutchinson", name: "Hutchinson", stroke: "var(--chart-hutch)", fill: "var(--chart-hutch-fill)" },
      { key: "nahutchpp", name: "NA-Hutch++", stroke: "var(--chart-na)", fill: "var(--chart-na-fill)" },
      { key: "hutchpp", name: "Hutch++", stroke: "var(--chart-hpp)", fill: "var(--chart-hpp-fill)" }
    ];
    const colorByKey = {
      hutchinson: "var(--chart-hutch)",
      nahutchpp: "var(--chart-na)",
      hutchpp: "var(--chart-hpp)"
    };
    const nameByKey = {
      hutchinson: "Hutchinson",
      nahutchpp: "NA-Hutch++",
      hutchpp: "Hutch++"
    };

    const mGrid = TRACK_D_DATA.m;
    const titleTxt = lang === "ko" ? panel.title.ko : panel.title.en;
    let svg = '<svg class="art-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(titleTxt) + '">';

    // Right comparison strip background (Paper Fig. 1 at m=1000 on identical Y scale)
    svg += '<rect x="' + splitX + '" y="' + padT + '" width="' + (rightEnd - splitX) + '" height="' + ph + '" rx="4" fill="var(--chart-strip-bg)"/>';

    // Zone headers strictly above plot area
    svg += '<text x="' + padL + '" y="14" font-size="11" font-weight="600" fill="var(--ink-muted)">' +
      esc(lang === "ko" ? "우리 재현 곡선 (m = 12..1008)" : "Our repro curves (m = 12..1008)") + "</text>";
    svg += '<text x="' + rightEnd + '" y="14" text-anchor="end" font-size="11" font-weight="600" fill="var(--ink)">' +
      esc(lang === "ko" ? "논문 Fig.1 (m=1000)" : "Paper Fig.1 (m=1000)") + "</text>";

    // Horizontal log grid across BOTH zones so height alignment is immediate
    panel.yTicks.forEach(function (tv) {
      const y = yOf(tv);
      svg += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + rightEnd + '" y2="' + y.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
      svg += '<text x="' + (padL - 7) + '" y="' + y.toFixed(1) + '" text-anchor="end" dominant-baseline="central" font-size="11" fill="var(--ink-muted)">' + powLabel(tv) + "</text>";
    });

    // Vertical log grid & X ticks in left zone
    [10, 100, 1000].forEach(function (mv) {
      const x = xOf(mv);
      svg += '<line x1="' + x.toFixed(1) + '" y1="' + padT + '" x2="' + x.toFixed(1) + '" y2="' + (H - padB) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
      svg += '<text x="' + x.toFixed(1) + '" y="' + (H - padB + 14) + '" text-anchor="middle" font-size="11" fill="var(--ink-muted)">' + mv + "</text>";
    });
    svg += '<text x="' + (padL + leftW / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="11" fill="var(--ink-muted)">' +
      esc(lang === "ko" ? "행렬-벡터 곱 예산 m" : "Matvec budget m") + "</text>";
    svg += '<text x="11" y="' + (padT + ph / 2).toFixed(1) + '" text-anchor="middle" font-size="11" fill="var(--ink-muted)" transform="rotate(-90 11 ' + (padT + ph / 2).toFixed(1) + ')">' +
      esc(lang === "ko" ? "상대 오차" : "Rel. error") + "</text>";

    // Left axes + vertical separator between Our Repro and Paper Fig. 1
    svg += '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="var(--chart-axis)" stroke-width="1.2"/>';
    svg += '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + rightEnd + '" y2="' + (H - padB) + '" stroke="var(--chart-axis)" stroke-width="1.2"/>';
    svg += '<line x1="' + splitX + '" y1="' + padT + '" x2="' + splitX + '" y2="' + (H - padB) + '" stroke="var(--chart-axis)" stroke-width="1.2" stroke-dasharray="4 3"/>';

    // 1) Optional IQR ribbons (hidden by default for clean curves; toggleable via button)
    methods.forEach(function (mObj) {
      const s = panel[mObj.key];
      const topPts = mGrid.map(function (mv, i) { return xOf(mv).toFixed(1) + "," + yOf(s.q75[i]).toFixed(1); });
      const botPts = mGrid.slice().reverse().map(function (mv, revI) {
        const i = mGrid.length - 1 - revI;
        return xOf(mv).toFixed(1) + "," + yOf(s.q25[i]).toFixed(1);
      });
      svg += '<polygon class="iqr-band" points="' + topPts.concat(botPts).join(" ") + '" fill="' + mObj.fill + '"/>';
    });

    // 2) Clean smooth median curves (solid dot ONLY at m=1008 endpoint; invisible hover targets on all points)
    methods.forEach(function (mObj) {
      const s = panel[mObj.key];
      const pts = mGrid.map(function (mv, i) { return xOf(mv).toFixed(1) + "," + yOf(s.med[i]).toFixed(1); });
      svg += '<polyline fill="none" stroke="' + mObj.stroke + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="' + pts.join(" ") + '"/>';
      const lastIdx = mGrid.length - 1;
      const ex = xOf(mGrid[lastIdx]);
      const ey = yOf(s.med[lastIdx]);
      svg += '<circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="3.2" fill="' + mObj.stroke + '"/>';
      mGrid.forEach(function (mv, i) {
        const cx = xOf(mv);
        const cy = yOf(s.med[i]);
        svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6" fill="transparent"><title>' +
          esc(mObj.name + " (m=" + mv + "): median " + fmtSci(s.med[i]) + ", IQR [" + fmtSci(s.q25[i]) + ", " + fmtSci(s.q75[i]) + "]") +
          "</title></circle>";
      });
    });

    // 3) Dedicated right strip: Paper Fig. 1 markers at exact true Y + non-overlapping text labels
    const markerX = splitX + 16;
    const labelX = splitX + 31;
    const paperItems = resolveLabelY(
      panel.paperEnd.map(function (p) {
        return {
          method: p.method,
          val: p.val,
          shortTxt: p.shortTxt,
          fullTxt: p.fullTxt,
          trueY: yOf(p.val)
        };
      }),
      padT + 10,
      H - padB - 8,
      16
    );

    paperItems.forEach(function (p) {
      const col = colorByKey[p.method];
      const ourEndVal = panel[p.method].med[mGrid.length - 1];
      const ourEndY = yOf(ourEndVal);
      const ourEndX = xOf(mGrid[mGrid.length - 1]);

      // Subtle guide bridging our m=1008 endpoint to Paper Fig. 1 marker across the divider
      svg += '<line x1="' + (ourEndX + 3.5).toFixed(1) + '" y1="' + ourEndY.toFixed(1) + '" x2="' + (markerX - 5).toFixed(1) + '" y2="' + p.trueY.toFixed(1) + '" stroke="' + col + '" stroke-width="1" stroke-dasharray="2 2" opacity="0.55"/>';

      // Elbow connector only if label was nudged vertically to prevent collision
      if (Math.abs(p.labelY - p.trueY) > 1.5) {
        svg += '<line x1="' + (markerX + 5).toFixed(1) + '" y1="' + p.trueY.toFixed(1) + '" x2="' + (labelX - 3).toFixed(1) + '" y2="' + p.labelY.toFixed(1) + '" stroke="' + col + '" stroke-width="1" opacity="0.65"/>';
      }

      // Unmistakable hollow diamond for Paper Fig. 1 reference value
      const r = 4.4;
      const dPts = [
        markerX.toFixed(1) + "," + (p.trueY - r).toFixed(1),
        (markerX + r).toFixed(1) + "," + p.trueY.toFixed(1),
        markerX.toFixed(1) + "," + (p.trueY + r).toFixed(1),
        (markerX - r).toFixed(1) + "," + p.trueY.toFixed(1)
      ].join(" ");
      svg += '<polygon points="' + dPts + '" fill="var(--surface)" stroke="' + col + '" stroke-width="2"><title>' +
        esc((lang === "ko" ? "논문 그림 1 판독 (" : "Paper Fig. 1 approx. (") + nameByKey[p.method] + ", m=1000): " + p.fullTxt) +
        "</title></polygon>";

      svg += '<text x="' + labelX + '" y="' + p.labelY.toFixed(1) + '" dominant-baseline="central" font-size="11" font-weight="600" fill="' + col + '">' + esc(p.shortTxt) + "</text>";
    });

    svg += "</svg>";
    return svg;
  }

  function renderTrackD(lang) {
    const ko = lang === "ko";
    const panelsHtml = TRACK_D_DATA.panels.map(function (p) {
      const title = ko ? p.title.ko : p.title.en;
      const badgeCls = p.warn ? "art-d-badge is-warn" : "art-d-badge";
      const badgeTxt = p.warn
        ? (ko ? p.claim + " 미재현" : p.claim + " not reproduced")
        : p.claim;
      const noteCls = p.noteWarn ? "art-d-note is-warn" : "art-d-note";
      const noteTxt = ko ? p.summary.ko : p.summary.en;
      return '<div class="art-d-panel">' +
        '<div class="art-d-panel-head">' +
          '<h5 class="art-d-panel-title">' + esc(title) + "</h5>" +
          '<span class="' + badgeCls + '">' + esc(badgeTxt) + "</span>" +
        "</div>" +
        buildTrackDPanelSvg(p, lang) +
        '<p class="' + noteCls + '">' + esc(noteTxt) + "</p>" +
      "</div>";
    }).join("");

    const gridCls = showTrackDIqr ? "art-d-grid" : "art-d-grid hide-iqr";
    const iqrLbl = ko
      ? (showTrackDIqr ? "IQR 음영: 켜짐" : "IQR 음영: 꺼짐")
      : (showTrackDIqr ? "25-75% IQR: On" : "25-75% IQR: Off");

    return '<div class="rp-artifact">' +
      '<div class="art-head">' +
        "<div>" +
          '<h4 class="art-title">' + esc(ko ? "논문 그림 1 재현 곡선과 원문 기준점 비교" : "Reproduced Figure 1 curves vs. paper reference points") + "</h4>" +
        "</div>" +
        '<a class="art-ext-link" href="' + esc(TRACK_D_DATA.paperUrl) + '" target="_blank" rel="noopener noreferrer">' +
          esc(ko ? "원 논문 arXiv:2010.09649 (Fig. 1)" : "Paper arXiv:2010.09649 (Fig. 1)") +
        "</a>" +
      "</div>" +

      '<div class="art-d-bar">' +
        '<div class="art-d-legend-group">' +
          '<span class="leg-item"><span class="leg-swatch leg-hutch" aria-hidden="true"></span><span>Hutchinson</span></span>' +
          '<span class="leg-item"><span class="leg-swatch leg-na" aria-hidden="true"></span><span>NA-Hutch++</span></span>' +
          '<span class="leg-item"><span class="leg-swatch leg-hpp" aria-hidden="true"></span><span>Hutch++</span></span>' +
          '<span class="leg-sep" aria-hidden="true">|</span>' +
          '<span class="leg-item"><span class="leg-diamond" aria-hidden="true"></span><span>' +
            esc(ko ? "오른쪽 영역: 논문 Fig. 1 판독 (m=1000)" : "Right strip: paper Fig. 1 (m=1000)") +
          "</span></span>" +
        "</div>" +
        '<button type="button" class="art-iqr-toggle" id="track-d-iqr-toggle" aria-pressed="' + (showTrackDIqr ? "true" : "false") + '">' +
          esc(iqrLbl) +
        "</button>" +
      "</div>" +

      '<div class="' + gridCls + '" id="track-d-grid">' + panelsHtml + "</div>" +

      '<p class="art-d-foot">' +
        esc(ko
          ? "왼쪽 실선은 D_iter_02(d=5000, 200회 시행) 3시드 평균 중앙값이며, 오른쪽 회색 영역의 빈 마름모는 같은 Y축 위에 배치한 원 논문 그림 1(m=1000) 판독 근사치(01_claims_selected.json)입니다."
          : "Left solid curves show 3-seed means of 200-trial medians from D_iter_02 (d=5000). The shaded right strip places Paper Figure 1 approximate readings at m=1000 (01_claims_selected.json) on the identical log Y-axis.") +
      "</p>" +
    "</div>";
  }

  window.AR_DEMOS_ARTIFACTS = {
    render: function (run, lang) {
      if (!run) return "";
      if (run.id === "track-c-theorem") return renderTrackC(lang);
      if (run.id === "track-d-repro") return renderTrackD(lang);
      return "";
    },
    bind: function (container, lang) {
      const btn = container ? container.querySelector("#track-d-iqr-toggle") : null;
      const grid = container ? container.querySelector("#track-d-grid") : null;
      if (!btn || !grid) return;
      btn.addEventListener("click", function () {
        showTrackDIqr = !showTrackDIqr;
        grid.classList.toggle("hide-iqr", !showTrackDIqr);
        btn.setAttribute("aria-pressed", showTrackDIqr ? "true" : "false");
        btn.textContent = lang === "ko"
          ? (showTrackDIqr ? "IQR 음영: 켜짐" : "IQR 음영: 꺼짐")
          : (showTrackDIqr ? "25-75% IQR: On" : "25-75% IQR: Off");
      });
    }
  };
})();
