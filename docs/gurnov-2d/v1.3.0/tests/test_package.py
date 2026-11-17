from pathlib import Path
import json
import re
import unittest
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
FRAMES = ROOT / 'frame_animations'

class GurnovPackageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rig = json.loads((ASSETS / 'skeleton.json').read_text(encoding='utf-8'))
        cls.motions = json.loads((ROOT / 'motion-presets.json').read_text(encoding='utf-8'))
        cls.sequences = json.loads((FRAMES / 'frame-sequences.json').read_text(encoding='utf-8'))
        cls.by_id = {layer['id']: layer for layer in cls.rig['layers']}

    def test_rig_has_17_unique_layers_and_valid_parents(self):
        self.assertEqual(len(self.rig['layers']), 17)
        self.assertEqual(len(self.by_id), 17)
        for layer in self.rig['layers']:
            parent = layer.get('parent', 'root')
            self.assertTrue(parent == 'root' or parent in self.by_id, layer['id'])
        for layer in self.rig['layers']:
            seen = {layer['id']}
            parent = layer.get('parent', 'root')
            while parent != 'root':
                self.assertNotIn(parent, seen)
                seen.add(parent)
                parent = self.by_id[parent].get('parent', 'root')

    def test_all_layer_pngs_are_rgba_370x940_and_nonempty(self):
        for layer in self.rig['layers']:
            path = ASSETS / layer['file']
            self.assertTrue(path.is_file(), str(path))
            with Image.open(path) as image:
                self.assertEqual(image.mode, 'RGBA', layer['file'])
                self.assertEqual(image.size, (370, 940), layer['file'])
                self.assertIsNotNone(image.getchannel('A').getbbox(), layer['file'])

    def test_motion_presets_reference_known_layers(self):
        self.assertEqual(len(self.motions['motions']), 6)
        for name, motion in self.motions['motions'].items():
            self.assertGreater(motion['durationMs'], 0, name)
            self.assertGreaterEqual(len(motion['keyframes']), 2, name)
            self.assertEqual(motion['keyframes'][0]['at'], 0, name)
            self.assertEqual(motion['keyframes'][-1]['at'], 1, name)
            for keyframe in motion['keyframes']:
                self.assertTrue(0 <= keyframe['at'] <= 1, name)
                self.assertTrue(set(keyframe['angles']).issubset(self.by_id), name)

    def test_reused_pose_pngs_have_transparent_backgrounds(self):
        for filename in self.sequences['sequences']['arms_pose_cycle']['source_frames']:
            with Image.open(FRAMES / 'frames' / filename) as image:
                self.assertEqual(image.size, (512, 512))
                self.assertEqual(image.convert('RGBA').getpixel((0, 0))[3], 0)
        with Image.open(FRAMES / 'frames' / '07_squat.png') as squat:
            self.assertEqual(squat.size, (512, 512))
            self.assertEqual(squat.convert('RGBA').getpixel((0, 0))[3], 0)

    def test_all_frame_based_gifs_exist_and_loop(self):
        expected = ['arm_raise_source.gif', 'full_pose_cycle_source.gif', 'arms_pose_cycle.gif',
                    'march_cycle.gif', 'side_bend_cycle.gif', 'squat_cycle.gif']
        for filename in expected:
            path = FRAMES / filename
            self.assertTrue(path.is_file(), str(path))
            with Image.open(path) as image:
                durations = [int(frame.info.get('duration', 0)) for frame in ImageSequence.Iterator(image)]
                loop = image.info.get('loop', 0)
            self.assertGreaterEqual(len(durations), 3, filename)
            self.assertGreater(sum(durations), 0, filename)
            self.assertEqual(loop, 0, filename)

    def test_frame_player_points_to_existing_2d_assets_only(self):
        html = (FRAMES / 'frame-player.html').read_text(encoding='utf-8')
        refs = re.findall(r'data-src="([^"]+)"', html)
        self.assertGreaterEqual(len(refs), 6)
        for ref in refs:
            self.assertTrue((FRAMES / ref).is_file(), ref)
        self.assertNotIn('.mp4', html.lower())

    def test_face_likeness_is_not_claimed_as_verified(self):
        notes = (ROOT / 'reference' / 'face-identity-notes.md').read_text(encoding='utf-8')
        self.assertIn('NOT PROVEN', notes)
        self.assertIn('не принят', notes.lower())

    def test_cutout_renderer_reports_joint_animation_as_not_accepted(self):
        report = json.loads((ROOT / 'previews' / 'render-report.json').read_text(encoding='utf-8'))
        self.assertLess(report['zero_pose_rgb_mae_foreground_vs_source'], 8)
        self.assertEqual(report['zero_pose_approx_reconstruction'], 'PASS')
        self.assertIn('FAIL_NOT_ACCEPTED', report['joint_animation_visual'])

if __name__ == '__main__':
    unittest.main(verbosity=2)
