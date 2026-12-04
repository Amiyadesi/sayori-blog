export const privacyDetails = {
	"zh-CN": [
		"Cloudflare 需要接收连接 IP 才能提供网站。博客的计数接口不读取或保存 IP、页面地址、查询参数或访客标识，不使用 Cookie 或浏览器存储，也不加载第三方统计脚本。",
		"发表评论时，comments.sayori.org 上的 Twikoo 会处理评论内容、昵称、你填写的邮箱和连接信息。评论与访问统计分开处理。如有疑问，请联系 me@sayori.org。",
	],
	"zh-Hant": [
		"Cloudflare 需要接收連線 IP 才能提供網站。部落格的計數端點不讀取或儲存 IP、頁面網址、查詢參數或訪客識別碼，不使用 Cookie 或瀏覽器儲存空間，也不載入第三方分析指令碼。",
		"發表留言時，comments.sayori.org 上的 Twikoo 會處理留言內容、暱稱、你填寫的電子郵件地址及連線資訊。留言與瀏覽統計分開處理。如有疑問，請聯絡 me@sayori.org。",
	],
	"en": [
		"Cloudflare receives your IP address to serve the blog. The blog’s counting endpoint does not read or store IP addresses, page URLs, query parameters or visitor IDs. It does not use cookies or browser storage, and it does not load third-party analytics scripts.",
		"If you leave a comment, Twikoo at comments.sayori.org processes your comment, nickname, any email you provide, and connection information separately from visit statistics. Questions: me@sayori.org.",
	],
	"ja": [
		"Cloudflareはページの配信に接続元のIPアドレスを受け取ります。集計用のサーバーは、IPアドレス、ページのURL、クエリパラメーター、訪問者IDを読み取ったり保存したりしません。Cookieやブラウザーのストレージ、外部のアクセス解析スクリプトも使用しません。",
		"コメントを投稿すると、Twikooは本文、ニックネーム、入力したメールアドレス、接続情報を処理します。お問い合わせ：me@sayori.org。",
	],
	"fr": [
		"Cloudflare reçoit votre adresse IP pour afficher les pages. Le serveur de comptage du blog ne lit ni ne conserve votre IP, l’adresse de la page, les paramètres d’URL ou un identifiant de visiteur. Il n’utilise ni cookies, ni stockage dans le navigateur, ni script d’analyse tiers.",
		"Si vous publiez un commentaire, Twikoo traite le texte, votre pseudonyme, l’adresse e-mail éventuellement fournie et les données de connexion. Contact : me@sayori.org.",
	],
	"ko": [
		"Cloudflare는 페이지를 제공하기 위해 접속 IP를 받습니다. 블로그의 집계 서버는 IP 주소, 페이지 주소, 쿼리 매개변수, 방문자 식별자를 읽거나 저장하지 않습니다. 쿠키나 브라우저 저장소, 외부 분석 스크립트도 사용하지 않습니다.",
		"댓글 작성 시 Twikoo는 댓글 내용, 닉네임, 입력한 이메일 주소와 접속 정보를 처리합니다. 문의: me@sayori.org.",
	],
	"es": [
		"Cloudflare recibe tu dirección IP para servir las páginas. El servidor de recuento del blog no lee ni guarda direcciones IP, direcciones de páginas, parámetros de URL ni identificadores de visitantes. No usa cookies ni almacenamiento del navegador, y no carga scripts de análisis de terceros.",
		"Si publicas un comentario, Twikoo procesa su texto, tu alias, el correo electrónico que hayas dado y los datos de conexión. Contacto: me@sayori.org.",
	],
	"de": [
		"Cloudflare erhält deine IP-Adresse, um die Seiten auszuliefern. Der Zählserver liest und speichert keine IP-Adressen, Seiten-URLs, URL-Parameter oder Besucherkennungen. Er verwendet weder Cookies noch Browserspeicher und lädt keine Analyseskripte von Drittanbietern.",
		"Wenn du einen Kommentar veröffentlichst, verarbeitet Twikoo den Text, deinen Anzeigenamen, eine ggf. angegebene E-Mail-Adresse und Verbindungsdaten. Kontakt: me@sayori.org.",
	],
	"pt-BR": [
		"A Cloudflare recebe seu endereço IP para exibir as páginas. O servidor de contagem do blog não lê nem armazena endereços IP, URLs de páginas, parâmetros de URL ou identificadores de visitantes. Também não usa cookies, armazenamento do navegador ou scripts de análise de terceiros.",
		"Quando você publica um comentário, o Twikoo trata o texto, o apelido, o e-mail que você informou e os dados de conexão. Contato: me@sayori.org.",
	],
} as const;

export const languageSuggestionNotice = {
	"zh-CN": "博客首页优先按浏览器语言推荐阅读版本；没有支持的语言时，使用 Cloudflare 提供的国家或地区代码。博客不保存该代码或 IP。手动选择的语言保存在此浏览器。",
	"zh-Hant": "部落格首頁優先依瀏覽器語言推薦閱讀版本；沒有支援的語言時，使用 Cloudflare 提供的國家或地區代碼。部落格不儲存該代碼或 IP。手動選擇的語言會儲存在此瀏覽器。",
	en: "The blog homepage suggests an edition based on your browser language, falling back to Cloudflare’s country or region code. The blog stores neither that code nor your IP for this feature. Your manual language choice is saved in this browser.",
	ja: "ブログのトップページでは、ブラウザーの言語設定を優先して表示言語を提案します。対応言語がない場合は、Cloudflare の国・地域コードを使います。この機能で国・地域コードや IP アドレスを保存することはありません。手動で選んだ言語はこのブラウザーに保存されます。",
	fr: "L’accueil du blog suggère une version selon la langue de votre navigateur ou, à défaut, le code de pays ou de région fourni par Cloudflare. Le blog ne conserve ni ce code ni votre adresse IP pour cette fonction. Votre choix manuel est mémorisé dans ce navigateur.",
	ko: "블로그 첫 화면은 브라우저 언어를 우선으로 읽기 언어를 제안합니다. 지원하는 언어가 없으면 Cloudflare의 국가 또는 지역 코드를 사용합니다. 이 기능은 해당 코드나 IP 주소를 저장하지 않습니다. 직접 선택한 언어는 이 브라우저에 저장됩니다.",
	es: "La portada del blog te sugiere una edición según el idioma de tu navegador o, en su defecto, el código de país o región de Cloudflare. Para esta función, el blog no guarda ese código ni tu IP. Si eliges un idioma, tu navegador recordará la elección.",
	de: "Die Blog-Startseite schlägt anhand deiner Browsersprache eine Ausgabe vor. Ist keine passende Sprache verfügbar, nutzt sie den Länder- oder Regionscode von Cloudflare. Für diese Funktion speichert der Blog weder den Code noch deine IP-Adresse. Deine manuelle Sprachauswahl bleibt in diesem Browser gespeichert.",
	"pt-BR": "A página inicial sugere uma edição de acordo com o idioma do navegador. Se não houver uma opção compatível, usa o código de país ou região da Cloudflare. O blog não armazena esse código nem seu IP para esse fim. A escolha manual fica salva neste navegador.",
} as const;

export const commentModerationNotice = {
	"zh-CN": "评论公开前可能由 OpenAI 和 Groq 自动审核。审核服务只收到评论文字及其中的链接域名，不接收你填写的邮箱或连接 IP。请勿在评论中填写私人信息。",
	"zh-Hant": "留言公開前可能由 OpenAI 和 Groq 自動審核。審核服務只收到留言文字及其中的連結網域，不會收到你填寫的電子郵件或連線 IP。請勿在留言中填寫個人資料。",
	"en": "Before publication, comments may be reviewed automatically by OpenAI and Groq. They receive comment text and any domains linked in it, not the email address you entered or your connection IP. Please leave private information out of your comment.",
	"ja": "コメントの公開前に、OpenAI と Groq による自動審査を行う場合があります。審査サービスに送るのは本文とリンク先のドメインのみで、入力したメールアドレスや接続元 IP は送りません。本文には個人情報を書かないでください。",
	"fr": "Avant publication, les commentaires peuvent être modérés automatiquement par OpenAI et Groq. Ces services reçoivent le texte et les noms de domaine des liens, mais ni l’adresse e-mail saisie ni l’adresse IP de connexion. N’indiquez pas de données personnelles dans vos commentaires.",
	"ko": "댓글은 공개되기 전에 OpenAI와 Groq의 자동 검토를 받을 수 있습니다. 검토 서비스에는 댓글 본문과 링크의 도메인만 전송되며, 입력한 이메일 주소나 접속 IP는 전송되지 않습니다. 댓글에 개인정보를 적지 마세요.",
	"es": "Antes de publicarse, los comentarios pueden pasar por la moderación automática de OpenAI y Groq. Estos servicios reciben el texto y los dominios de los enlaces, no tu correo ni la IP de conexión. No incluyas datos personales en el comentario.",
	"de": "Vor der Veröffentlichung können Kommentare automatisch von OpenAI und Groq geprüft werden. Die Dienste erhalten den Text und die Domains verlinkter Seiten, nicht deine eingegebene E-Mail-Adresse oder deine Verbindungs-IP. Gib im Kommentar bitte keine privaten Daten an.",
	"pt-BR": "Antes da publicação, os comentários podem passar pela moderação automática da OpenAI e da Groq. Os serviços recebem o texto e os domínios dos links, mas não o e-mail informado nem o IP da conexão. Não inclua dados pessoais no comentário.",
} as const;
