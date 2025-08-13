import { Test, TestingModule } from '@nestjs/testing';
import { GatewayModule } from './gateway.module';
import { GatewayController } from './gateway.controller';
import { GatewayService } from './gateway.service';

describe('GatewayModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [GatewayModule],
    }).compile();
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });

  it('should have GatewayController defined', () => {
    const controller = module.get<GatewayController>(GatewayController);
    expect(controller).toBeDefined();
  });

  it('should have GatewayService defined', () => {
    const service = module.get<GatewayService>(GatewayService);
    expect(service).toBeDefined();
  });
});
