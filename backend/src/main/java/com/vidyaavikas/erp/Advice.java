package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Errors become the same JSON answers the Node server gave. */
@RestControllerAdvice
public class Advice {
    @ExceptionHandler(Throwable.class)
    public void handle(Throwable e, HttpServletResponse res) { if (!res.isCommitted()) write(res, e); }

    static void write(HttpServletResponse res, Throwable e) {
        res.resetBuffer();
        if (e instanceof Api.HttpError h) { Api.json(res, h.code, h.body); return; }
        if (e instanceof org.springframework.web.HttpRequestMethodNotSupportedException || e instanceof org.springframework.web.servlet.resource.NoResourceFoundException) {
            Api.json(res, 404, J.o("error", "Unknown request.")); return;
        }
        e.printStackTrace();
        Api.json(res, 500, J.o("error", "Something went wrong on the server."));
    }
}
