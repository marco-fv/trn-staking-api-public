import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'genesis-validators', timestamps: true })
export class GenesisValidator {
  @Prop({ required: true })
  stash: string;

  @Prop({ required: true })
  lockedBalance: string;
}

export type GenesisValidatorDocument = GenesisValidator & Document;

export const GenesisValidatorSchema = SchemaFactory.createForClass(GenesisValidator);
