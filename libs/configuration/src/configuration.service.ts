/* eslint-disable @typescript-eslint/no-explicit-any */
import { Inject, Injectable } from '@nestjs/common';

import Convict, { Path } from 'convict';
import dotenv from 'dotenv';
import * as fs from 'fs';

@Injectable()
export class ConfigurationService<TSchema> {
  schema: Convict.Schema<TSchema>;
  config: Convict.Config<TSchema>;

  constructor(@Inject('SCHEMA') schema: Convict.Schema<TSchema>) {
    this.schema = schema;
    dotenv.config();
    this.config = Convict(schema);
    this.config.validate({ allowed: 'warn' });
  }

  get(configName: Path<TSchema>) {
    return this.config.get(configName);
  }

  async writeEnvExample(app: string) {
    const envs: any[] = [];
    this.fetchEnvName(this.schema, envs);

    const content = envs.map((env) => `${env}`);
    const path = `${app}/.env.example`;
    //write to file
    if (fs.existsSync(path)) {
      fs.unlinkSync(path);
    }

    fs.writeFileSync(path, content.join('\n'), { encoding: 'utf8', flag: 'w' });
  }

  fetchEnvName(node: any, envs: string[]) {
    if (typeof node.env === 'string' && node.env.length > 0) {
      envs.push(`${node.env}=${node.default}`);
      return;
    } else {
      const keys = Object.keys(node);
      if (keys.length > 0) {
        for (let i = 0; i < keys.length; i++) {
          this.fetchEnvName(node[keys[i]], envs);
        }
      }
      return;
    }
  }
}
