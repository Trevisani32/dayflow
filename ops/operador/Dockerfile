FROM docker:29.10.2-cli-alpine3.25
RUN apk add --no-cache bash age curl jq openssl util-linux coreutils findutils grep sed tzdata
COPY producao/ /opt/dayflow/
COPY tunel/ /opt/tunel/
COPY operador/ /opt/operador/
RUN printf '#!/bin/sh\nexec bash /opt/dayflow/bin/dayflow.sh "$@"\n' > /usr/local/bin/dayflow \
 && chmod 755 /usr/local/bin/dayflow \
 && mkdir -p /var/lib/dayflow/estado /var/lib/dayflow/segredos /var/lib/dayflow/backups \
 && chmod 700 /var/lib/dayflow/estado /var/lib/dayflow/segredos /var/lib/dayflow/backups
ENV TZ=America/Sao_Paulo DOCKER_CONFIG=/tmp/.docker
ENTRYPOINT []
CMD ["bash", "/opt/dayflow/bin/operador.sh"]
