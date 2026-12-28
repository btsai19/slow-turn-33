# 慢轉 33 Slow Turn 33

黑膠聆聽空間的展示網站，中英雙語。店、樂團和唱片都是虛構的，不會真的收訂位或收費。

- 右上角的唱片是語言開關：A 面中文、B 面英文，按下去 3D 唱片會跟著翻面
- 往下捲：鏡頭推進溝槽，溝槽拉直，再變成聲波，最後唱片落到唱盤上
- 六張唱片可以試聽，音樂用 Web Audio 即時合成，沒有音檔
- 打開聲音後，唱片相撞會發出音符（預設靜音）
- 預約只存在瀏覽器的 localStorage

## 在自己電腦上看

不用安裝或編譯，但要用本機伺服器開，直接點兩下 `index.html` 不會有 3D 和互動：

    python -m http.server 8733

然後開 http://localhost:8733 。網址加 `?lang=en` 可以直接看英文版。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `index.html` | 頁面結構和中英文案 |
| `style.css` | 樣式 |
| `app.js` | 語言、選片、預約、捲動狀態。換成 Firebase 只要改 `Store` |
| `records.js` | 六張唱片的資料、封面和和弦 |
| `scene.js` | 3D 場景、碰撞、唱盤 |
| `audio.js` | 音樂和碰撞聲 |
| `tools/fonts.py` | 改文案後執行一次，重新產生字型檔（需要 `pip install fonttools`） |

## 授權

- Three.js 0.187.0：MIT，見 `vendor/three-LICENSE.txt`
- Noto Serif TC、Noto Sans TC（只留用到的字）：SIL Open Font License 1.1，https://openfontlicense.org
