FROM golang:1.26-alpine AS b
WORKDIR /s
COPY go.mod *.go ./
RUN CGO_ENABLED=0 go vet ./... && CGO_ENABLED=0 go test ./... && CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /art-auth . && mkdir /vide
FROM scratch
COPY --from=b /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=b /art-auth /art-auth
COPY --from=b --chown=10001:10001 /vide /donnees
USER 10001:10001
ENTRYPOINT ["/art-auth"]
