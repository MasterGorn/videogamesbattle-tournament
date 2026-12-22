import {createPreview} from '../src/preview.mjs';
import {withPreviewStore} from '../src/preview-store.mjs';

export default createPreview({store:withPreviewStore});
