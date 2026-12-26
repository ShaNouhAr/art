FROM golang:1.26-alpine AS b
WORKDIR /s
COPY go.mod *.go ./
RUN gofmt -l . && CGO_ENABLED=0 go vet ./... && CGO_ENABLED=0 go test ./... && CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /art-auth .
FROM scratch
COPY --from=b /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=b /art-auth /art-auth
USER 10001:10001
ENTRYPOINT ["/art-auth"]
