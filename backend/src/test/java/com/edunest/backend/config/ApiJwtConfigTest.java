package com.edunest.backend.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

class ApiJwtConfigTest {
    private static final String ISSUER = "https://identity.example.invalid/realms/fixture";
    private static RSAKey trusted;
    private static JwtDecoder decoder;

    @BeforeAll
    static void setup() throws Exception {
        trusted = new RSAKeyGenerator(2048).generate();
        NimbusJwtDecoder verifier = NimbusJwtDecoder.withPublicKey(trusted.toRSAPublicKey()).build();
        verifier.setJwtValidator(ApiJwtConfig.validators(ISSUER));
        decoder = verifier;
    }

    @Test
    void acceptsSignedAccessTokenForEduNest() {
        assertEquals(List.of("edunest-api"), decoder.decode(encode(trusted, claims -> {})).getAudience());
    }

    @Test
    void rejectsUntrustedSigningKey() throws Exception {
        RSAKey other = new RSAKeyGenerator(2048).generate();
        assertThrows(JwtException.class, () -> decoder.decode(encode(other, claims -> {})));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("invalidClaims")
    void rejectsInvalidAccessTokenClaims(String reason, Consumer<JwtClaimsSet.Builder> change) {
        assertThrows(JwtException.class, () -> decoder.decode(encode(trusted, change)), reason);
    }

    static Stream<Arguments> invalidClaims() {
        return Stream.of(
                invalid("audience", b -> b.audience(List.of("account"))),
                invalid("missing audience", b -> b.claims(m -> m.remove("aud"))),
                invalid("issuer", b -> b.issuer("https://other.example.invalid")),
                invalid("expired", b -> b.expiresAt(Instant.now().minusSeconds(120))),
                invalid("missing expiration", b -> b.claims(m -> m.remove("exp"))),
                invalid("missing subject", b -> b.claims(m -> m.remove("sub"))),
                invalid("not valid yet", b -> b.notBefore(Instant.now().plusSeconds(120))),
                invalid("ID token", b -> b.claim("typ", "ID")));
    }

    private static Arguments invalid(String reason, Consumer<JwtClaimsSet.Builder> change) {
        return Arguments.of(reason, change);
    }

    private static String encode(RSAKey key, Consumer<JwtClaimsSet.Builder> change) {
        var claims = JwtClaimsSet.builder().issuer(ISSUER).subject(UUID.randomUUID().toString())
                .audience(List.of("edunest-api")).issuedAt(Instant.now().minusSeconds(600))
                .expiresAt(Instant.now().plusSeconds(600)).claim("typ", "Bearer");
        change.accept(claims);
        return new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(key)))
                .encode(JwtEncoderParameters.from(claims.build())).getTokenValue();
    }
}
