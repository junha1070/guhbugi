# Guhbugi · 거북이 키우기

바닷속 거북이를 오래 돌보며 키우는 세로 화면 힐링 웹게임입니다. 설치 없이 `index.html` 을 열면 됩니다.

- 낮과 밤, 실제 날씨에 따라 바다가 달라집니다. (날씨: Open-Meteo)
- 한국어, 中文, English, 日本語, Español, Русский 를 지원합니다.
- 로그인하지 않으면 기록이 그 기기에만 저장됩니다. 로그인하면 다른 기기에서도 이어집니다.

## 기록 저장 서버 연결 (Supabase)

1. Supabase 에서 새 프로젝트를 만듭니다.
2. SQL Editor 에서 `supabase/setup.sql` 전체를 실행합니다.
3. Authentication 설정에서 이메일 확인(Confirm email)을 끄고, URL Configuration 의 Site URL 에 게임 주소를 넣습니다.
4. `js/config.js` 에 프로젝트 URL 과 공개용(publishable / anon) 키를 넣습니다. secret 키는 넣지 않습니다.
5. 게임에서 관리자 아이디로 회원가입한 뒤 `supabase/admin.sql` 을 실행합니다.

비밀번호 재설정 메일을 플레이어에게 보내려면 Supabase 에 메일 발송(SMTP) 설정이 따로 필요합니다.
