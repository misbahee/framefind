# FrameFind

A privacy-first event photography platform that lets Organizers upload event photographs and lets Participants find photos of themselves using a Selfie.

## Language

**FrameFind**:
The event photography platform and product.
_Avoid_: FaceFind

**Organizer**:
A user who creates and owns an Event, uploads Photos, and triggers face scanning.
_Avoid_: Owner, Host, Admin

**Participant**:
An authenticated user who joins an Event via an Invitation link and searches for their Photos using a Selfie.
_Avoid_: Member, Guest, Attendee

**Event**:
A photography collection created by an Organizer where Photos are uploaded, indexed, and searched.
_Avoid_: Album, Gallery, Project

**Photo**:
An image uploaded by an Organizer to an Event and processed for face embeddings.
_Avoid_: Asset, Image, Picture

**Invitation**:
A token-based link generated for an Event that allows authenticated users to join as Participants.
_Avoid_: Invite link, Share code

**Selfie**:
A transient photograph submitted by a Participant to search for matching Photos within an Event.
_Avoid_: Query image, Avatar
