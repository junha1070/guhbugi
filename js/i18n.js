'use strict';
/* 6개국어 문자열. {n}, {s}, {v} 는 치환 자리. */
const LANGS = { ko: '한국어', zh: '简体中文', en: 'English', ja: '日本語', es: 'Español', ru: 'Русский' };

const I18N = {
  ko: {
    title: '거북이 키우기', start: '화면을 터치하면 시작해요',
    status: '{n}의 현재상태 : {s}',
    joy: '기쁨', calm: '평온함', hungry: '배고픔', bored: '심심함', smelly: '똥 냄새남', fierce: '까칠함', sleep: '수면중',
    happy: '행복도', water: '수질', food: '포만감',
    shop: '옷장 · 상점', ads: '광고 보상', settings: '설정', close: '닫기', ok: '확인',
    clean: '물갈이', feed: '밥 주기', worm: '밀웜',
    feedHint: '사료 버튼을 꾹 누른 채 물 위로 드래그하세요', waterOk: '물이 이미 깨끗해요', cleaned: '물이 맑아졌어요!',
    partyTitle: '특식 파티', partyDesc: '광고를 보면 15초 동안 새우 파티가 열려요. 헤엄치는 새우를 터치하면 거북이가 잡아먹어요!',
    watch: '광고 보고 시작', adParty: '광고 보고 특식 파티하기', adGold: '광고 보고 100골드 얻기',
    adWait: '광고 시청 중…', adNote: '임시 대기 화면입니다',
    partyGo: '새우를 터치하세요!', partyDone: '특식 파티 완료! 행복도 +35%', gotGold: '+{v} 골드',
    levelUp: '레벨 {v} 달성!', noGold: '골드가 부족해요', maxDolls: '인형은 최대 5개까지예요',
    equip: '착용', unequip: '해제', language: '언어', bgm: '배경음악', sfx: '효과음', volume: '볼륨',
    name: '거북이 이름', nameAsk: '거북이의 이름을 지어주세요', namePh: '꼬북이', together: '함께한 시간', dhm: '{d}일 {h}시간 {m}분',
    fierceMsg: '{n}이(가) 사나워졌어요… 특식 파티나 꾸준한 돌봄이 필요해요', recovered: '{n}이(가) 다시 온순해졌어요!', boost: '수영 속도 1.5배!',
    test: '테스트', tDay: '+24시간 경과', tGold: '골드 +5000', tLevel: '레벨 +100', tWeather: '날씨 변경', tNight: '낮/밤 전환', tReset: '처음부터 다시', tReset2: '한 번 더 누르면 초기화',
    clear: '맑음', cloudy: '흐림', rain: '비', storm: '뇌우', snow: '눈', auto: '자동'
  },
  zh: {
    title: '养乌龟', start: '点击屏幕开始',
    status: '{n}的当前状态：{s}',
    joy: '开心', calm: '平静', hungry: '饥饿', bored: '无聊', smelly: '便便好臭', fierce: '暴躁', sleep: '睡眠中',
    happy: '幸福度', water: '水质', food: '饱食度',
    shop: '衣柜 · 商店', ads: '广告奖励', settings: '设置', close: '关闭', ok: '确定',
    clean: '换水', feed: '喂食', worm: '面包虫',
    feedHint: '按住饲料按钮并在水面上拖动', waterOk: '水已经很干净了', cleaned: '水变清澈了！',
    partyTitle: '大餐派对', partyDesc: '观看广告即可开启15秒虾虾派对。点击游动的虾，乌龟就会去抓来吃！',
    watch: '看广告并开始', adParty: '看广告开启大餐派对', adGold: '看广告获得100金币',
    adWait: '广告播放中…', adNote: '这是临时等待画面',
    partyGo: '快点击虾！', partyDone: '大餐派对完成！幸福度 +35%', gotGold: '+{v} 金币',
    levelUp: '达到 {v} 级！', noGold: '金币不足', maxDolls: '最多只能带5个玩偶',
    equip: '穿戴', unequip: '卸下', language: '语言', bgm: '背景音乐', sfx: '音效', volume: '音量',
    name: '乌龟名字', nameAsk: '给乌龟取个名字吧', namePh: '小龟', together: '相伴时间', dhm: '{d}天 {h}小时 {m}分',
    fierceMsg: '{n}变得暴躁了…需要大餐派对或持续的照顾', recovered: '{n}又变温顺了！', boost: '游泳速度1.5倍！',
    test: '测试', tDay: '经过 +24小时', tGold: '金币 +5000', tLevel: '等级 +100', tWeather: '切换天气', tNight: '切换昼夜', tReset: '重新开始', tReset2: '再按一次即重置',
    clear: '晴', cloudy: '多云', rain: '雨', storm: '雷雨', snow: '雪', auto: '自动'
  },
  en: {
    title: 'My Little Turtle', start: 'Tap anywhere to start',
    status: "{n}'s status : {s}",
    joy: 'Joyful', calm: 'Calm', hungry: 'Hungry', bored: 'Bored', smelly: 'Smells poop', fierce: 'Grumpy', sleep: 'Sleeping',
    happy: 'Happiness', water: 'Water', food: 'Fullness',
    shop: 'Wardrobe · Shop', ads: 'Ad rewards', settings: 'Settings', close: 'Close', ok: 'OK',
    clean: 'Clean', feed: 'Feed', worm: 'Mealworm',
    feedHint: 'Hold the food button and drag over the water', waterOk: 'The water is already clean', cleaned: 'The water is clear again!',
    partyTitle: 'Shrimp Party', partyDesc: 'Watch an ad to start a 15-second shrimp party. Tap a swimming shrimp and your turtle will catch it!',
    watch: 'Watch ad & start', adParty: 'Watch an ad for a party', adGold: 'Watch an ad for 100 gold',
    adWait: 'Ad playing…', adNote: 'This is a placeholder screen',
    partyGo: 'Tap the shrimp!', partyDone: 'Party complete! Happiness +35%', gotGold: '+{v} gold',
    levelUp: 'Level {v} reached!', noGold: 'Not enough gold', maxDolls: 'You can bring up to 5 dolls',
    equip: 'Wear', unequip: 'Take off', language: 'Language', bgm: 'Music', sfx: 'Sound effects', volume: 'Volume',
    name: 'Turtle name', nameAsk: 'Give your turtle a name', namePh: 'Shelly', together: 'Time together', dhm: '{d}d {h}h {m}m',
    fierceMsg: '{n} has turned grumpy… It needs a shrimp party or steady care', recovered: '{n} is gentle again!', boost: 'Swimming 1.5x faster!',
    test: 'Test', tDay: '+24 hours', tGold: 'Gold +5000', tLevel: 'Level +100', tWeather: 'Change weather', tNight: 'Day / night', tReset: 'Start over', tReset2: 'Tap again to reset',
    clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Storm', snow: 'Snow', auto: 'Auto'
  },
  ja: {
    title: 'カメさん育成', start: '画面をタッチしてスタート',
    status: '{n}の現在の状態 : {s}',
    joy: 'ごきげん', calm: 'おだやか', hungry: 'はらぺこ', bored: 'たいくつ', smelly: 'うんちくさい', fierce: 'ピリピリ', sleep: 'おやすみ中',
    happy: '幸福度', water: '水質', food: '満腹度',
    shop: 'クローゼット・ショップ', ads: '広告リワード', settings: '設定', close: '閉じる', ok: '決定',
    clean: '水かえ', feed: 'ごはん', worm: 'ミルワーム',
    feedHint: 'エサボタンを押したまま水の上をドラッグしてね', waterOk: '水はもうきれいです', cleaned: '水がきれいになりました！',
    partyTitle: 'ごちそうパーティー', partyDesc: '広告を見ると15秒間のエビパーティーが始まります。泳ぐエビをタッチするとカメが食べに行くよ！',
    watch: '広告を見て開始', adParty: '広告を見てパーティー', adGold: '広告を見て100ゴールド',
    adWait: '広告を再生中…', adNote: '仮の待機画面です',
    partyGo: 'エビをタッチ！', partyDone: 'パーティー完了！幸福度 +35%', gotGold: '+{v} ゴールド',
    levelUp: 'レベル{v}達成！', noGold: 'ゴールドが足りません', maxDolls: 'ぬいぐるみは5個までです',
    equip: 'つける', unequip: 'はずす', language: '言語', bgm: 'BGM', sfx: '効果音', volume: '音量',
    name: 'カメの名前', nameAsk: 'カメに名前をつけてね', namePh: 'カメ吉', together: '一緒に過ごした時間', dhm: '{d}日 {h}時間 {m}分',
    fierceMsg: '{n}がピリピリしています…パーティーか、毎日のお世話が必要です', recovered: '{n}がまたおだやかになりました！', boost: '泳ぐ速さ1.5倍！',
    test: 'テスト', tDay: '+24時間経過', tGold: 'ゴールド +5000', tLevel: 'レベル +100', tWeather: '天気を変更', tNight: '昼/夜 切替', tReset: '最初から', tReset2: 'もう一度押すと初期化',
    clear: '晴れ', cloudy: 'くもり', rain: '雨', storm: '雷雨', snow: '雪', auto: '自動'
  },
  es: {
    title: 'Mi Tortuguita', start: 'Toca la pantalla para empezar',
    status: 'Estado actual de {n} : {s}',
    joy: 'Alegre', calm: 'Tranquila', hungry: 'Con hambre', bored: 'Aburrida', smelly: 'Huele a caca', fierce: 'Arisca', sleep: 'Durmiendo',
    happy: 'Felicidad', water: 'Agua', food: 'Saciedad',
    shop: 'Armario · Tienda', ads: 'Premios por anuncios', settings: 'Ajustes', close: 'Cerrar', ok: 'Aceptar',
    clean: 'Limpiar', feed: 'Alimentar', worm: 'Gusano',
    feedHint: 'Mantén pulsado el botón de comida y arrastra sobre el agua', waterOk: 'El agua ya está limpia', cleaned: '¡El agua está clara!',
    partyTitle: 'Fiesta de camarones', partyDesc: 'Mira un anuncio y empieza una fiesta de 15 segundos. ¡Toca un camarón y tu tortuga irá a comérselo!',
    watch: 'Ver anuncio y empezar', adParty: 'Ver anuncio: fiesta', adGold: 'Ver anuncio: 100 de oro',
    adWait: 'Reproduciendo anuncio…', adNote: 'Pantalla de espera provisional',
    partyGo: '¡Toca los camarones!', partyDone: '¡Fiesta completada! Felicidad +35%', gotGold: '+{v} de oro',
    levelUp: '¡Nivel {v} alcanzado!', noGold: 'No tienes suficiente oro', maxDolls: 'Puedes llevar hasta 5 muñecos',
    equip: 'Poner', unequip: 'Quitar', language: 'Idioma', bgm: 'Música', sfx: 'Efectos', volume: 'Volumen',
    name: 'Nombre de la tortuga', nameAsk: 'Ponle nombre a tu tortuga', namePh: 'Tuga', together: 'Tiempo juntos', dhm: '{d} d {h} h {m} min',
    fierceMsg: '{n} está arisca… Necesita una fiesta o cuidados constantes', recovered: '¡{n} vuelve a ser dócil!', boost: '¡Nada 1,5 veces más rápido!',
    test: 'Prueba', tDay: '+24 horas', tGold: 'Oro +5000', tLevel: 'Nivel +100', tWeather: 'Cambiar clima', tNight: 'Día / noche', tReset: 'Empezar de cero', tReset2: 'Toca otra vez para borrar',
    clear: 'Despejado', cloudy: 'Nublado', rain: 'Lluvia', storm: 'Tormenta', snow: 'Nieve', auto: 'Auto'
  },
  ru: {
    title: 'Моя черепашка', start: 'Коснитесь экрана, чтобы начать',
    status: '{n} — текущее состояние : {s}',
    joy: 'Радость', calm: 'Спокойствие', hungry: 'Голод', bored: 'Скука', smelly: 'Пахнет какашками', fierce: 'Сердится', sleep: 'Спит',
    happy: 'Счастье', water: 'Вода', food: 'Сытость',
    shop: 'Гардероб · Магазин', ads: 'Награды за рекламу', settings: 'Настройки', close: 'Закрыть', ok: 'Готово',
    clean: 'Чистка', feed: 'Кормить', worm: 'Червячок',
    feedHint: 'Удерживайте кнопку корма и ведите пальцем по воде', waterOk: 'Вода уже чистая', cleaned: 'Вода снова прозрачная!',
    partyTitle: 'Креветочный пир', partyDesc: 'Посмотрите рекламу — и начнётся 15-секундный пир. Коснитесь креветки, и черепашка её поймает!',
    watch: 'Смотреть и начать', adParty: 'Реклама за пир', adGold: 'Реклама за 100 золота',
    adWait: 'Идёт реклама…', adNote: 'Это временный экран ожидания',
    partyGo: 'Касайтесь креветок!', partyDone: 'Пир окончен! Счастье +35%', gotGold: '+{v} золота',
    levelUp: 'Достигнут уровень {v}!', noGold: 'Не хватает золота', maxDolls: 'Можно взять не больше 5 игрушек',
    equip: 'Надеть', unequip: 'Снять', language: 'Язык', bgm: 'Музыка', sfx: 'Звуки', volume: 'Громкость',
    name: 'Имя черепашки', nameAsk: 'Дайте черепашке имя', namePh: 'Тоша', together: 'Времени вместе', dhm: '{d} д {h} ч {m} мин',
    fierceMsg: '{n} сердится… Нужен пир или постоянная забота', recovered: '{n} снова в добром настроении!', boost: 'Плавает в 1,5 раза быстрее!',
    test: 'Тест', tDay: '+24 часа', tGold: 'Золото +5000', tLevel: 'Уровень +100', tWeather: 'Сменить погоду', tNight: 'День / ночь', tReset: 'Начать заново', tReset2: 'Нажмите ещё раз для сброса',
    clear: 'Ясно', cloudy: 'Облачно', rain: 'Дождь', storm: 'Гроза', snow: 'Снег', auto: 'Авто'
  }
};

/* 회원·기록 저장 문자열 : [ko, zh, en, ja, es, ru] */
Object.entries({
  record: ['기록 저장', '保存记录', 'Save progress', '記録の保存', 'Guardar progreso', 'Сохранение'],
  recordGo: ['로그인하고 다른 기기에서 이어하기', '登录后可在其他设备继续', 'Log in to play on any device', 'ログインして他の端末でも続ける', 'Inicia sesión para seguir en otro dispositivo', 'Войти и играть на любом устройстве'],
  haveId: ['이미 계정이 있어요 · 로그인', '已有账号 · 登录', 'I have an account · Log in', 'アカウントをお持ちの方 · ログイン', 'Ya tengo cuenta · Entrar', 'У меня есть аккаунт · Войти'],
  login: ['로그인', '登录', 'Log in', 'ログイン', 'Entrar', 'Войти'], signup: ['회원가입', '注册', 'Sign up', '新規登録', 'Crear cuenta', 'Регистрация'], logout: ['로그아웃', '退出登录', 'Log out', 'ログアウト', 'Cerrar sesión', 'Выйти'],
  userId: ['아이디', '账号', 'ID', 'ID', 'Usuario', 'Логин'], email: ['이메일', '邮箱', 'Email', 'メールアドレス', 'Correo', 'Почта'], pw: ['비밀번호', '密码', 'Password', 'パスワード', 'Contraseña', 'Пароль'], pw2: ['비밀번호 확인', '确认密码', 'Confirm password', 'パスワード(確認)', 'Repite la contraseña', 'Повторите пароль'],
  idRule: ['영문 소문자, 숫자, _ 로 4~20자', '4~20位小写字母、数字或 _', '4–20 lowercase letters, numbers or _', '英小文字・数字・_ で4〜20文字', '4–20 letras minúsculas, números o _', '4–20 строчных латинских букв, цифр или _'], pwRule: ['8자 이상', '至少8位', 'At least 8 characters', '8文字以上', 'Mínimo 8 caracteres', 'Не менее 8 символов'], mailNote: ['비밀번호를 다시 정할 때만 써요', '仅用于重置密码', 'Only used to reset your password', 'パスワード再設定にのみ使います', 'Solo para restablecer la contraseña', 'Только для сброса пароля'],
  forgot: ['비밀번호를 잊었어요', '忘记密码', 'Forgot password', 'パスワードを忘れた', 'Olvidé mi contraseña', 'Забыли пароль?'], forgotDesc: ['가입한 이메일로 비밀번호를 다시 정하는 링크를 보내드려요.', '我们会向注册邮箱发送重置链接。', 'We will email you a link to set a new password.', '登録したメールに再設定リンクを送ります。', 'Te enviaremos un enlace para crear una nueva contraseña.', 'Мы отправим ссылку для смены пароля.'], sendMail: ['메일 보내기', '发送邮件', 'Send email', 'メールを送る', 'Enviar correo', 'Отправить'], mailSent: ['메일을 보냈어요. 편지함을 확인해주세요.', '邮件已发送，请查收。', 'Email sent. Check your inbox.', 'メールを送りました。受信箱を確認してください。', 'Correo enviado. Revisa tu bandeja.', 'Письмо отправлено. Проверьте почту.'], newPw: ['새 비밀번호', '新密码', 'New password', '新しいパスワード', 'Nueva contraseña', 'Новый пароль'],
  confirmMail: ['가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해주세요.', '已发送确认邮件，点击链接后请登录。', 'Check your email to confirm, then log in.', '確認メールを送りました。リンクを押してからログインしてください。', 'Confirma tu correo y luego inicia sesión.', 'Подтвердите почту по ссылке и войдите.'],
  autoSave: ['30초마다, 그리고 게임을 닫을 때 자동으로 저장돼요.', '每30秒及关闭游戏时自动保存。', 'Saved every 30 seconds and when you close the game.', '30秒ごとと、ゲームを閉じるときに自動保存します。', 'Se guarda cada 30 segundos y al cerrar el juego.', 'Сохраняется каждые 30 секунд и при закрытии игры.'], savedAt: ['{t}에 저장됨', '{t} 已保存', 'Saved at {t}', '{t} に保存', 'Guardado a las {t}', 'Сохранено в {t}'], notSaved: ['아직 저장 전', '尚未保存', 'Not saved yet', 'まだ保存されていません', 'Aún sin guardar', 'Ещё не сохранено'], saveNow: ['지금 저장', '立即保存', 'Save now', '今すぐ保存', 'Guardar ahora', 'Сохранить сейчас'], retry: ['다시 연결', '重新连接', 'Try again', '再接続', 'Reintentar', 'Повторить'], adminPage: ['관리자 화면', '管理员页面', 'Admin', '管理者画面', 'Administración', 'Администратор'],
  chooseT: ['어떤 기록으로 할까요?', '使用哪份记录？', 'Which progress?', 'どちらの記録を使う？', '¿Qué progreso usar?', 'Какой прогресс оставить?'], chooseD: ['고르지 않은 기록은 사라져요.', '未选择的记录将被删除。', 'The one you do not pick will be erased.', '選ばなかった記録は消えます。', 'El que no elijas se borrará.', 'Другой прогресс будет удалён.'], useCloud: ['계정에 저장된 기록', '账号中的记录', 'Saved in my account', 'アカウントの記録', 'El de mi cuenta', 'Из аккаунта'], useLocal: ['이 기기의 기록', '本设备的记录', 'On this device', 'この端末の記録', 'El de este dispositivo', 'С этого устройства'],
  giftGot: ['선물이 도착했어요!', '收到礼物！', 'A gift arrived!', 'プレゼントが届きました！', '¡Llegó un regalo!', 'Вам подарок!'],
  cloudOff: ['기록 저장을 준비하고 있어요. 지금은 이 기기에만 저장돼요.', '云端保存准备中，目前仅保存在本设备。', 'Online saving is not ready yet. Your progress is saved on this device.', '準備中です。今はこの端末にのみ保存されます。', 'Aún no está listo. El progreso se guarda en este dispositivo.', 'Пока недоступно. Прогресс хранится на этом устройстве.'],
  eNet: ['연결하지 못했어요. 잠시 뒤 다시 해주세요.', '连接失败，请稍后再试。', 'Could not connect. Try again shortly.', '接続できませんでした。少し後でお試しください。', 'No se pudo conectar. Inténtalo luego.', 'Нет связи. Попробуйте позже.'], eLogin: ['다시 로그인해주세요.', '请重新登录。', 'Please log in again.', 'もう一度ログインしてください。', 'Vuelve a iniciar sesión.', 'Войдите снова.'], eLogout: ['저장하지 못해서 로그아웃하지 않았어요. 잠시 뒤 다시 해주세요.', '保存失败，未退出登录。请稍后再试。', 'Could not save, so you are still logged in. Try again shortly.', '保存できなかったためログアウトしていません。', 'No se pudo guardar; la sesión sigue abierta.', 'Не удалось сохранить, поэтому выход отменён.'],
  eTaken: ['이미 쓰고 있는 아이디예요.', '该账号已被使用。', 'That ID is taken.', 'このIDは使われています。', 'Ese usuario ya existe.', 'Этот логин занят.'], eMailUsed: ['이미 가입한 이메일이에요.', '该邮箱已注册。', 'That email is already registered.', 'このメールは登録済みです。', 'Ese correo ya está registrado.', 'Эта почта уже зарегистрирована.'], eMail: ['이메일 주소를 확인해주세요.', '请检查邮箱地址。', 'Check the email address.', 'メールアドレスを確認してください。', 'Revisa el correo.', 'Проверьте адрес почты.'], eId: ['아이디는 영문 소문자, 숫자, _ 로 4~20자예요.', '账号须为4~20位小写字母、数字或 _。', 'Use 4–20 lowercase letters, numbers or _.', 'IDは英小文字・数字・_ で4〜20文字です。', 'Usa 4–20 letras minúsculas, números o _.', 'Логин: 4–20 строчных латинских букв, цифр или _.'], ePwShort: ['비밀번호는 8자 이상이어야 해요.', '密码至少8位。', 'Use at least 8 characters.', 'パスワードは8文字以上です。', 'Mínimo 8 caracteres.', 'Минимум 8 символов.'], ePwDiff: ['비밀번호가 서로 달라요.', '两次密码不一致。', 'Passwords do not match.', 'パスワードが一致しません。', 'Las contraseñas no coinciden.', 'Пароли не совпадают.'], eWrong: ['아이디나 비밀번호가 맞지 않아요.', '账号或密码错误。', 'Wrong ID or password.', 'IDまたはパスワードが違います。', 'Usuario o contraseña incorrectos.', 'Неверный логин или пароль.'], eMany: ['시도가 너무 많아요. 15분 뒤 다시 해주세요.', '尝试次数过多，请15分钟后再试。', 'Too many tries. Wait 15 minutes.', '試行回数が多すぎます。15分後にお試しください。', 'Demasiados intentos. Espera 15 minutos.', 'Слишком много попыток. Подождите 15 минут.'],
  tDown10: ['레벨 −10', '等级 −10', 'Level −10', 'レベル −10', 'Nivel −10', 'Уровень −10'], tDown100: ['레벨 −100', '等级 −100', 'Level −100', 'レベル −100', 'Nivel −100', 'Уровень −100'],
  tBolt: ['번개 보기', '闪电', 'Lightning', '稲妻', 'Rayo', 'Молния']
}).forEach(([k, v]) => ['ko', 'zh', 'en', 'ja', 'es', 'ru'].forEach((l, i) => { I18N[l][k] = v[i]; }));

let curLang = 'ko';

function tr(key, vars) {
  let s = (I18N[curLang] && I18N[curLang][key]) || I18N.ko[key] || key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}
