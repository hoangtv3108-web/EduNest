FROM caddy:2.11.9-builder AS builder

WORKDIR /src

COPY go.mod go.sum ./

RUN go mod download && go mod verify

COPY . .

RUN CGO_ENABLED=0 go build \
    -mod=readonly \
    -trimpath \
    -buildvcs=false \
    -o /usr/bin/caddy \
    ./cmd/caddy

FROM edunest-caddy:7d-remediation

COPY --from=builder /usr/bin/caddy /usr/bin/caddy
