# Jongbin Kim · Research Portfolio

자율주행 모빌리티, 로봇, 메카트로닉스 연구를 소개하는 영문 포트폴리오입니다. 사이트 주소는 <https://jongbin.pages.dev>입니다. GitHub에서 파일을 수정하고 `Commit changes`를 누르면 Cloudflare Pages가 `main` 브랜치를 자동으로 배포합니다.

- **이름과 연구 소개**는 [content/profile.json](content/profile.json)에서 수정합니다. `name`은 이름, `focusAreas`는 첫 화면의 연구 키워드, `introduction`과 `bio`는 학업과 연구 소개입니다. 두 항목에서는 `[표시할 글자](https://주소)` 형식으로 문장 속에 링크를 넣을 수 있고, `laboratoryUrl`을 비워 두면 소개 아래의 연구실 링크가 숨겨집니다. `education`, `experience`, `skills`, `awards`, `publications`에서 학력, 경력, 기술, 수상, 논문을 각각 수정할 수 있습니다.
- **2026 News**는 [content/profile.json](content/profile.json)의 `news`에서 관리합니다. `title`은 소제목, `items`의 `period`와 `text`는 시기와 한 줄 내용이며 최신 항목을 위에 둡니다. `items`를 비우면 News 영역이 숨겨집니다.
- **Skills 아이콘**은 [assets/skills.js](assets/skills.js)에서 항목 이름으로 연결됩니다. `logos`는 [assets/skill-icons](assets/skill-icons/)에 저장한 로고를, `glyphs`는 직접 그린 컬러 아이콘을 사용합니다. 로고 출처는 [SOURCES.md](assets/skill-icons/SOURCES.md)에 있습니다.
- **발표**는 [content/profile.json](content/profile.json)의 `talks`에서 관리합니다. `period`, `title`, `description`에 발표 시기, 제목, 장소를 입력하고 발표 자료나 영상이 공개되면 `url`에 주소를 넣습니다.
- **프로필 링크**는 `links`에서 수정합니다. `linkedin`과 `scholar`는 각각 공개 프로필 주소이고 `email`은 Contact 버튼에서 사용할 이메일 주소입니다.
- **프로젝트 8개**는 [content/projects.json](content/projects.json)에 있습니다. 배열에서 처음 3개가 홈의 대표 카드로 표시되고, [전체 연구](research.html)에서는 모두 볼 수 있습니다. `keywords`는 전체 연구 목록의 키워드, `summary`는 카드 소개, `overview`는 연구 개요, `approach`는 기술 접근, `validation`과 `results`는 실험 결과에 사용합니다. 각 프로젝트의 `slug`는 공유 주소에 쓰이므로 제목을 수정할 때도 그대로 두면 기존 링크가 유지됩니다.
- **프로필 사진**은 `photo.src`, 마우스를 올렸을 때의 사진은 `photo.alternateSrc`에서 경로를 바꿉니다. 두 사진은 정사각형으로 준비하면 같은 크기로 표시됩니다. `photo.alt`에는 이미지 설명을 입력하고 추가 캡션이 필요하면 `photo.caption`을 채웁니다. **CV**는 [assets/CV.pdf](assets/CV.pdf)를 최종 PDF로 교체하면 같은 링크를 사용할 수 있습니다.
- **프로젝트 사진**은 해당 항목의 `image.src`, `image.alt`, `image.caption`을 수정합니다. `"image": null`인 프로젝트에는 기본 일러스트가 표시됩니다. 사진을 추가하려면 다른 프로젝트의 `image` 형식을 복사해 사용합니다.
- **실험 영상**은 프로젝트의 `video.title`과 `video.url`을 수정합니다. YouTube나 Vimeo 주소는 외부 링크로 열리고, `assets/example.mp4`처럼 직접 재생 가능한 MP4 주소는 상세 페이지에 플레이어로 표시됩니다. 주소가 `null`인 경우 교체용 로버 시뮬레이션이 표시됩니다.
- **탭 아이콘**은 [assets/favicon.svg](assets/favicon.svg)이며, `favicon-48.png`와 `apple-touch-icon.png`는 같은 그림의 PNG입니다.
- **레이아웃과 색상**은 [assets/styles.css](assets/styles.css)에 있습니다. [첫 화면](index.html)은 [국립중앙박물관의 김홍도 《장터길》](https://www.museum.go.kr/MUSEUM/contents/M0502000000.do?relicId=550&schM=view&searchId=search)로 시작합니다. 스크롤 전환은 [assets/mobility.js](assets/mobility.js)에 있습니다. `About the painting`을 열 때 보이는 작품 해설은 [첫 화면](index.html)의 `artwork-panel`에서 수정할 수 있습니다. 첫 화면에서는 상단 메뉴가 그림 위에 글자만 보이고, 스크롤해 About이 올라오면 어두운 배너와 로봇 아이콘이 나타납니다. 이 전환 시점은 [첫 화면](index.html)의 `is-over-artwork`를 다루는 스크립트에서 조절합니다. 연구 상세 페이지의 공통 양식은 [project.html](project.html)과 [assets/project.js](assets/project.js)에 있습니다.

Cloudflare Pages 프로젝트 `jongbin`이 `main` 브랜치의 루트 폴더를 빌드 없이 그대로 게시합니다. 예전 GitHub Pages 주소(`jbin02.github.io/research-portfolio`)도 같은 파일을 게시하지만, 각 HTML 맨 위의 스크립트가 방문자를 새 주소의 같은 페이지로 보냅니다. 컴퓨터에서 미리 보려면 이 폴더에서 `python -m http.server 8000`을 실행한 후 브라우저에서 `http://127.0.0.1:8000`을 엽니다.
