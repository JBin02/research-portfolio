# Jongbin Kim · Research Portfolio

자율주행 모빌리티, 로봇, 메카트로닉스 연구를 소개하는 영문 포트폴리오입니다. GitHub에서 파일을 수정하고 `Commit changes`를 누르면 GitHub Pages에 반영됩니다.

- **이름과 연구 소개**는 [content/profile.json](content/profile.json)에서 수정합니다. `name`은 이름, `headline`은 첫 화면의 한 줄 소개, `introduction`과 `bio`는 학업과 연구 소개입니다. `education`, `experience`, `skills`, `awards`, `publications`에서 학력, 활동, 기술, 수상, 논문을 각각 수정할 수 있습니다.
- **발표**는 [content/profile.json](content/profile.json)의 `talks`에서 관리합니다. `period`, `title`, `description`에 발표 시기, 제목, 장소를 입력하고 발표 자료나 영상이 공개되면 `url`에 주소를 넣습니다.
- **프로필 링크**는 `links`에서 수정합니다. `linkedin`과 `scholar`는 각각 공개 프로필 주소이고 `email`은 Contact 버튼에서 사용할 이메일 주소입니다.
- **프로젝트 8개**는 [content/projects.json](content/projects.json)에 있습니다. 배열에서 처음 3개가 홈의 대표 카드로 표시되고, [전체 연구](research.html)에서는 모두 볼 수 있습니다. `keywords`는 전체 연구 목록의 키워드, `summary`는 카드 소개, `overview`는 연구 개요, `approach`는 기술 접근, `validation`과 `results`는 실험 결과에 사용합니다. 각 프로젝트의 `slug`는 공유 주소에 쓰이므로 제목을 수정할 때도 그대로 두면 기존 링크가 유지됩니다.
- **프로필 사진**을 교체하려면 [assets/jongbin-kim.jpg](assets/jongbin-kim.jpg)를 바꿉니다. 다른 이름의 파일을 [assets](assets/)에 올린 경우 `photo.src`도 새 경로로 수정합니다. `photo.alt`에는 이미지 설명을 입력하고 추가 캡션이 필요하면 `photo.caption`을 채웁니다. **CV**는 [assets/CV.pdf](assets/CV.pdf)를 최종 PDF로 교체하면 같은 링크를 사용할 수 있습니다.
- **프로젝트 사진**은 해당 항목의 `image.src`, `image.alt`, `image.caption`을 수정합니다. `"image": null`인 프로젝트에는 기본 일러스트가 표시됩니다. 사진을 추가하려면 다른 프로젝트의 `image` 형식을 복사해 사용합니다.
- **실험 영상**은 프로젝트의 `video.title`과 `video.url`을 수정합니다. YouTube나 Vimeo 주소는 외부 링크로 열리고, `assets/example.mp4`처럼 직접 재생 가능한 MP4 주소는 상세 페이지에 플레이어로 표시됩니다. 주소가 `null`인 경우 교체용 로버 시뮬레이션이 표시됩니다.
- **레이아웃과 색상**은 [assets/styles.css](assets/styles.css)에 있습니다. [첫 화면](index.html)은 [국립중앙박물관의 김홍도 《장터길》](https://www.museum.go.kr/MUSEUM/contents/M0502000000.do?relicId=550&schM=view&searchId=search)에서 시작합니다. 마차, 증기차, 일반 승용차가 실제 차량 사진을 바탕으로 재구성한 풍경에 나타납니다. 이후 [Denys Nevozhai가 찍은 상하이 옌안동루 나들목 항공 사진](https://commons.wikimedia.org/wiki/File:Yan%27an_East_Road_Interchange,_Shanghai,_China_(Unsplash).jpg)에 도로와 차량 경로 그래픽이 겹쳐지며 About으로 연결됩니다. 전환 속도는 [assets/mobility.js](assets/mobility.js)에서, 각 장면의 표시 영역은 [assets/styles.css](assets/styles.css)에서 관리합니다. 연구 상세 페이지의 공통 양식은 [project.html](project.html)과 [assets/project.js](assets/project.js)에 있습니다.

GitHub Pages의 게시 소스는 `main` 브랜치의 `/ (root)`입니다. 설치나 빌드 없이 게시됩니다. 컴퓨터에서 미리 보려면 이 폴더에서 `python -m http.server 8000`을 실행한 후 브라우저에서 `http://127.0.0.1:8000`을 엽니다.
