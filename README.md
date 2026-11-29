# Jongbin Kim · Research Portfolio

자율주행 모빌리티, 로봇, 메카트로닉스 연구를 소개하는 영문 포트폴리오입니다. GitHub에서 파일을 수정하고 `Commit changes`를 누르면 GitHub Pages에 반영됩니다.

- **소개, 외부 링크, 경력, 기술, 수상, 논문**은 [content/profile.json](content/profile.json)에서 수정합니다. `links.linkedin`의 빈 따옴표 안에 LinkedIn 주소를 넣으면 링크가 활성화됩니다.
- **프로젝트 8개**는 [content/projects.json](content/projects.json)에 있습니다. 배열에서 처음 3개가 홈의 대표 카드로 표시됩니다. `summary`는 카드 소개, `overview`는 연구 개요, `approach`는 기술 접근, `validation`과 `results`는 실험 결과에 사용합니다. 각 프로젝트의 `slug`는 공유 주소에 쓰이므로 제목을 수정할 때도 그대로 두면 기존 링크가 유지됩니다.
- **프로필 사진**은 새 이미지 파일을 [assets](assets/)에 올리고 `photo.src`, `photo.alt`, `photo.caption`을 수정합니다. 최종 사진에 별도 설명이 필요 없으면 `caption`을 빈 문자열 `""`로 둡니다. **CV**는 [assets/CV.pdf](assets/CV.pdf)를 최종 PDF로 교체하면 같은 링크를 사용할 수 있습니다.
- **프로젝트 사진**은 해당 항목의 `image.src`, `image.alt`, `image.caption`을 수정합니다. `"image": null`인 프로젝트에 사진을 넣을 때는 다른 프로젝트의 `image` 형식을 복사해 사용합니다.
- **실험 영상**은 프로젝트의 `video.title`과 `video.url`을 수정합니다. YouTube나 Vimeo 주소는 외부 링크로 열리고, `assets/example.mp4`처럼 직접 재생 가능한 MP4 주소는 상세 페이지에 플레이어로 표시됩니다. 주소가 `null`인 경우 교체용 로버 시뮬레이션이 표시됩니다.
- **레이아웃과 색상**은 [assets/styles.css](assets/styles.css)에 있습니다. 홈 양식은 [index.html](index.html), 모든 프로젝트가 공유하는 상세 양식은 [project.html](project.html)과 [assets/project.js](assets/project.js)에 있습니다.

GitHub Pages의 게시 소스는 `main` 브랜치의 `/ (root)`입니다. 설치나 빌드 없이 게시됩니다. 컴퓨터에서 미리 보려면 이 폴더에서 `python -m http.server 8000`을 실행한 후 브라우저에서 `http://127.0.0.1:8000`을 엽니다.
