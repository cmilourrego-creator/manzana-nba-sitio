// Cada opción se aplica encima de la v225 (que ya es la opción A)
module.exports = {
  A: '',
  B: `.mz-wordmark span { background: none !important; -webkit-text-fill-color: #F4F7FB !important; color: #F4F7FB !important; }
      .mz-wordmark { position: relative; padding-bottom: 7px; }
      .mz-wordmark::after { content: ""; position: absolute; left: 0; bottom: 0; width: 76px; height: 3px; border-radius: 2px; background: linear-gradient(90deg, #E5484D 0 25%, #F59E1B 25% 50%, #F2C94C 50% 75%, #2FB86B 75%); }
      #app-dl-btn { background: #F4F7FB !important; color: #000 !important; border-color: #F4F7FB !important; }
      #app-dl-btn::after { display: none; }`,
  C: `.mz-wordmark span { background: linear-gradient(90deg, #2FB86B, #6BD99B) !important; -webkit-background-clip: text !important; background-clip: text !important; }
      #app-dl-btn { background: linear-gradient(135deg, #34C77B, #1F9D6B) !important; color: #04210f !important; border: 0 !important; }
      #app-dl-btn::after { display: none; }
      #mz-quick button svg { color: #2FB86B !important; }`,
  D: `.mz-wordmark span { display: inline-block; background: #0E0E11 !important; -webkit-text-fill-color: #F4F7FB !important; color: #F4F7FB !important; padding: 2px 7px 1px; margin-left: 2px; border-radius: 7px; border: 2px solid transparent; background-image: linear-gradient(#0E0E11, #0E0E11), linear-gradient(90deg, #E5484D, #F59E1B, #F2C94C, #2FB86B) !important; background-origin: border-box !important; background-clip: padding-box, border-box !important; -webkit-background-clip: padding-box, border-box !important; }`,
};
