package com.edunest.backend.security;

import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import java.security.Principal;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.function.RouterFunction;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.servlet.view.xslt.XsltView;
import org.springframework.web.servlet.view.xslt.XsltViewResolver;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@AutoConfigureMockMvc
class SpringMvcExposureTest {

    @Autowired
    ApplicationContext context;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping mappings;

    @Test
    void exposesOnlyTheApplicationSecurityChain() {
        assertEquals(Set.of("securityFilterChain"),
            context.getBeansOfType(SecurityFilterChain.class).keySet());
    }

    @Test
    void doesNotRegisterFunctionalMvcRoutes() {
        assertTrue(context.getBeansOfType(RouterFunction.class).isEmpty());
    }

    @Test
    void applicationHandlersDoNotBindRequestPropertyPathsToModels() {
        for (var handler : mappings.getHandlerMethods().values()) {
            if (!handler.getBeanType().getName().startsWith("com.edunest.backend.")) {
                continue;
            }
            for (var parameter : handler.getMethodParameters()) {
                var type = parameter.getParameterType();
                assertFalse(parameter.hasParameterAnnotation(ModelAttribute.class), handler.toString());
                boolean resolvedWithoutModelBinding = BeanUtils.isSimpleProperty(type)
                    || parameter.hasParameterAnnotation(AuthenticationPrincipal.class)
                    || parameter.hasParameterAnnotation(RequestBody.class)
                    || parameter.hasParameterAnnotation(RequestParam.class)
                    || parameter.hasParameterAnnotation(RequestPart.class)
                    || Principal.class.isAssignableFrom(type)
                    || ServletRequest.class.isAssignableFrom(type)
                    || ServletResponse.class.isAssignableFrom(type);
                assertTrue(resolvedWithoutModelBinding, () -> handler + " parameter " + type.getName());
            }
        }
    }

    @Test
    void noXsltViewBeans() {
        assertTrue(
            context.getBeansOfType(XsltView.class).isEmpty(),
            "XsltView bean detected"
        );

        assertTrue(
            context.getBeansOfType(XsltViewResolver.class).isEmpty(),
            "XsltViewResolver bean detected"
        );

        System.out.println("PASS: No XSLT view beans");
    }

    @Test
    void applicationControllersAreRestEndpoints() {
        int checked = 0;

        for (var entry : mappings.getHandlerMethods().entrySet()) {
            var handler = entry.getValue();
            var type = handler.getBeanType();

            if (!type.getName().startsWith("com.edunest.backend.")) {
                continue;
            }

            checked++;

            boolean rest =
                AnnotatedElementUtils.hasAnnotation(
                    type, RestController.class
                )
                || AnnotatedElementUtils.hasAnnotation(
                    type, ResponseBody.class
                )
                || AnnotatedElementUtils.hasAnnotation(
                    handler.getMethod(), ResponseBody.class
                );

            assertTrue(rest, handler.toString());
        }

        assertTrue(checked > 0);

        System.out.println(
            "PASS: REST handler methods checked = " + checked
        );
    }

    @Test
    void noDeclaredSseOrViewFragmentEndpoints() {
        int checked = 0;

        for (var entry : mappings.getHandlerMethods().entrySet()) {
            var mapping = entry.getKey();
            var handler = entry.getValue();

            if (!handler.getBeanType().getName()
                    .startsWith("com.edunest.backend.")) {
                continue;
            }

            checked++;

            for (var media :
                    mapping.getProducesCondition()
                           .getProducibleMediaTypes()) {

                boolean sse =
                    media.getType().equalsIgnoreCase("text")
                    && media.getSubtype()
                            .equalsIgnoreCase("event-stream");

                assertFalse(sse, handler.toString());
            }

            String result = handler.getMethod()
                .getGenericReturnType().getTypeName();

            assertFalse(result.contains("SseEmitter"), result);
            assertFalse(result.contains("FragmentsRendering"), result);
            assertFalse(result.contains("ModelAndView"), result);
            assertFalse(result.contains("ResponseBodyEmitter"), result);
        }

        assertTrue(checked > 0);

        System.out.println(
            "PASS: No declared SSE or fragment handlers; checked = "
            + checked
        );
    }
}
