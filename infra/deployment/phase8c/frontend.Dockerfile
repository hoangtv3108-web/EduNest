# Use the verified Linux/AMD64 RC2 runtime, including Alpine security patches.
FROM edunest-frontend:phase8-rc2

RUN rm -rf /usr/share/nginx/html && mkdir -p /usr/share/nginx/html
COPY dist/ /usr/share/nginx/html/
