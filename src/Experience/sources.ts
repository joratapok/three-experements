export interface ISourceTypes {
  name: string;
  type: 'texture' | 'gltfModel' | 'cubeTexture';
  path: string | string[];
}

export const sources: ISourceTypes[] = [
  {
    name: 'model',
    type: 'gltfModel',
    path: 'model.glb',
  },
];
