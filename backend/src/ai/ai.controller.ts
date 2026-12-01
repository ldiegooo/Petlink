import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AiService } from './ai.service';
import { MatchSuggestionsRequestDto } from './dto/match-suggestions.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /**
   * TAREA-S4-07 (ACT-F15-01, ACT-F15-02):
   * Servicio de asistencia de IA orientativa (POST /api/v1/ai/match-suggestions).
   * Compara rasgos físicos, proximidad geográfica (referencia inicial 3 km) y fechas
   * para sugerir posibles coincidencias entre reportes perdidos y encontrados,
   * incluyendo salvaguardas éticas explícitas de no conclusividad (RF-31, RB-24).
   */
  @Post('match-suggestions')
  @HttpCode(HttpStatus.OK)
  async getMatchSuggestions(@Body() dto: MatchSuggestionsRequestDto) {
    return this.aiService.getMatchSuggestions(dto);
  }
}
