// 「すべて選択」チェックボックスのインラインスクリプト。
// JSX の子として描画され Hono がエスケープするので、ソースに & < > " ' を含めてはいけない。
// そのためクォートはテンプレートリテラルで、ループは比較演算子を使わない形にしている。
export const SELECT_ALL_SCRIPT = "const t = document.getElementById(`action-toggle`); if (t) { t.hidden = false; t.addEventListener(`change`, function () { for (const c of document.querySelectorAll(`input[name=_selected]`)) { c.checked = t.checked } }) }";
// SELECT_ALL_SCRIPT の base64 SHA-256。CSP の `script-src` がこれを許可する。
// スクリプトを編集したらこの定数も更新する (テストで再計算して照合する)。
export const SELECT_ALL_SCRIPT_SHA256 = "v/peDHOfIZWrfvqqPHbyzhkt2GMZ+0UvE0ARRSfmSAU=";
//# sourceMappingURL=select-all.js.map