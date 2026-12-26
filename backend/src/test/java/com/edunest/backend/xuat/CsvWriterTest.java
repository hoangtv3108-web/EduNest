package com.edunest.backend.xuat;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.junit.jupiter.api.Test;

class CsvWriterTest {
    @Test
    void preservesTextAndEscapesSpreadsheetPrefixes() {
        assertEquals("'=1+1", CsvWriter.chongCongThuc("=1+1"));
        assertEquals("'  =1+1", CsvWriter.chongCongThuc("  =1+1"));
        assertEquals("'＠SUM", CsvWriter.chongCongThuc("＠SUM"));
        assertEquals("'\n+1", CsvWriter.chongCongThuc("\n+1"));
        assertEquals("Bình thường,\"x,y\"\r\n", CsvWriter.dong(List.of("Bình thường", "x,y")));
    }
}
