FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node server.cjs accounts.cjs backup.cjs ./
COPY --chown=node:node ritm/dist/ ./ritm/dist/
RUN mkdir /data /backups && chown node:node /data /backups
ENV HOST=0.0.0.0 PORT=18741 DATA_DIR=/data
USER node
EXPOSE 18741
CMD ["node","server.cjs"]
