import { Family } from '../models/Family.js';
import { Memory } from '../models/Memory.js';
import { LovedOne } from '../models/LovedOne.js';
import { Album } from '../models/Album.js';
import { Timeline } from '../models/Timeline.js';
import { Capsule } from '../models/Capsule.js';
import { LibraryPhoto } from '../models/LibraryPhoto.js';
import { FamilyQuestion } from '../models/FamilyQuestion.js';
import { VoiceNote } from '../models/VoiceNote.js';
import { Book } from '../models/Book.js';
import { PublicStory } from '../models/PublicStory.js';
import { GuestInvite } from '../models/GuestInvite.js';
import { GuestContribution } from '../models/GuestContribution.js';
import { EventWall } from '../models/EventWall.js';
import { Subscription } from '../models/Subscription.js';
import { ArchiveChunk } from '../models/ArchiveChunk.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { removeBookFiles } from './book-files.js';
import { deleteMediaAsset } from './media.js';

/** Permanently erase a family and every record / media file that belongs to it. */
export async function cascadeDeleteFamily(family: any) {
  const familyId = family._id;
  const [books, assets] = await Promise.all([
    Book.find({ family: familyId }).select('_id').lean(),
    MediaAsset.find({ family: familyId }),
  ]);
  for (const book of books as any[]) await removeBookFiles(String(book._id)).catch(() => undefined);
  for (const asset of assets) await deleteMediaAsset(asset).catch(() => undefined);
  await Promise.all([
    Memory.deleteMany({ family: familyId }),
    LovedOne.deleteMany({ family: familyId }),
    Album.deleteMany({ family: familyId }),
    Timeline.deleteMany({ family: familyId }),
    Capsule.deleteMany({ family: familyId }),
    LibraryPhoto.deleteMany({ family: familyId }),
    FamilyQuestion.deleteMany({ family: familyId }),
    VoiceNote.deleteMany({ family: familyId }),
    Book.deleteMany({ family: familyId }),
    PublicStory.deleteMany({ family: familyId }),
    GuestInvite.deleteMany({ family: familyId }),
    GuestContribution.deleteMany({ family: familyId }),
    EventWall.deleteMany({ family: familyId }),
    Subscription.deleteMany({ family: familyId }),
    ArchiveChunk.deleteMany({ family: familyId }),
    ChatMessage.deleteMany({ family: familyId }),
    Notification.deleteMany({ family: familyId }),
    User.updateMany({ familyId }, { $set: { familyId: null } }),
    Family.deleteOne({ _id: familyId }),
  ]);
}
